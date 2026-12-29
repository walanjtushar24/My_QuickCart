import { NextResponse } from "next/server";
import Stripe from "stripe";
import connectDB from "@/config/db";
import Order from "@/models/Order";
import User from "@/models/User";
import { inngest } from "@/config/inngest";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");
    if (!sessionId) {
      return NextResponse.json({ success: false, message: "Missing session_id" }, { status: 400 });
    }

    await connectDB();

    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (!session || session.payment_status !== "paid") {
      return NextResponse.json({ success: false, message: "Payment not completed" }, { status: 400 });
    }

    const orderId = session.metadata?.orderId;
    const userId = session.metadata?.userId;
    if (!orderId || !userId) {
      return NextResponse.json({ success: false, message: "Order metadata missing" }, { status: 400 });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });
    }

    // Update order status if not already updated
    if (order.status !== "paid") {
      order.status = "Order Placed";
      await order.save();

      // Send to Inngest (same as original flow)
      await inngest.send({
        name: "order/created",
        data: {
          orderId: order._id.toString(),
          userId: order.userId,
          address: order.address,
          items: order.items,
          amount: order.amount,
          date: order.date,
        },
      });
    }

    // Clear user's cart if the user exists
    const user = await User.findById(userId);
    if (user) {
      user.cartItems = {};
      await user.save();
    }

    return NextResponse.json({ success: true, message: "Order Placed Successfully", orderId });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
