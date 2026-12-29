import { NextResponse } from "next/server";
import { getAuth } from "@clerk/nextjs/server";
import Stripe from "stripe";
import connectDB from "@/config/db";
import Product from "@/models/Product";
import Order from "@/models/Order";
import User from "@/models/User";
import { inngest } from "@/config/inngest";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(request) {
  try {
    const { userId } = getAuth(request);
    if (!userId) {
      return NextResponse.json({ success: false, message: "Not authenticated" }, { status: 401 });
    }

    const { address, items } = await request.json();
    if (!address || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, message: "Invalid data" }, { status: 400 });
    }

    await connectDB();

    // Build line items and compute totals
    const lineItems = [];
    let amount = 0;

    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) {
        return NextResponse.json({ success: false, message: `Product not found: ${item.product}` }, { status: 404 });
      }
      const unit = Math.round(Number(product.offerPrice) * 100); // cents
      amount += product.offerPrice * item.quantity;
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: { name: product.name },
          unit_amount: unit,
        },
        quantity: item.quantity,
      });
    }

    const totalAmount = amount + Math.floor(amount * 0.02);

    // Create order in DB with payment completed (since Stripe will handle payment)
    const newOrder = await Order.create({
      userId,
      address,
      items,
      amount: totalAmount,
      date: Date.now(),
      status: "Order Placed",
      payment: true,
      paymentMethod: "Stripe",
    });

    // Send to Inngest for processing (same as original flow)
    await inngest.send({
      name: "order/created",
      data: {
        orderId: newOrder._id.toString(),
        userId,
        address,
        items,
        amount: totalAmount,
        date: Date.now(),
      },
    });

    // Clear user's cart
    try {
      const user = await User.findById(userId);
      if (user) {
        user.cartItems = {};
        await user.save();
      }
    } catch (userError) {
      // Silent error handling
    }

    const origin = request.headers.get("origin") || request.headers.get("referer") || "http://localhost:3000";

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: lineItems,
      success_url: `${origin}/order-placed?session_id={CHECKOUT_SESSION_ID}&payment_success=true`,
      cancel_url: `${origin}/cart`,
      metadata: { orderId: String(newOrder._id), userId },
    });

    return NextResponse.json({ success: true, url: session.url, orderId: newOrder._id });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
