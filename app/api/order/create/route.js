import connectDB from "@/config/db";
import { inngest } from "@/config/inngest";
import Product from "@/models/Product";
import User from "@/models/User";
import Order from "@/models/Order"; // ✅ ADD THIS - Import Order model
import { getAuth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const { userId } = getAuth(request);

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Not authenticated",
        },
        { status: 401 }
      );
    }

    const { address, items } = await request.json();

    if (!address || items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid data",
        },
        { status: 400 }
      );
    }

    await connectDB();

    // Calculate amount using Promise.all
    const itemPromises = items.map(async (item) => {
      const product = await Product.findById(item.product);
      if (!product) {
        throw new Error(`Product not found: ${item.product}`);
      }
      return product.offerPrice * item.quantity;
    });

    const itemAmounts = await Promise.all(itemPromises);
    const amount = itemAmounts.reduce(
      (total, itemAmount) => total + itemAmount,
      0
    );
    const totalAmount = amount + Math.floor(amount * 0.02);

    // ✅ SOLUTION: Save order to MongoDB FIRST (before Inngest)
    const newOrder = await Order.create({
      userId,
      address,
      items,
      amount: totalAmount,
      date: Date.now(),
      status: "Order Placed",
      payment: true,
      paymentMethod: "COD",
    });

    // Then send to Inngest (optional - for processing)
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

    // Clear cart if user exists
    try {
      const user = await User.findById(userId);
      if (user) {
        user.cartItems = {};
        await user.save();
      }
    } catch (userError) {
      // Silent error handling
    }

    return NextResponse.json({
      success: true,
      message: "Order Placed Successfully",
      orderId: newOrder._id,
      totalAmount: totalAmount,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error.message,
      },
      { status: 500 }
    );
  }
}
