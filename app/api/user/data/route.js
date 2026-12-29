import connectDB from "@/config/db";
import User from "@/models/User";
import { getAuth, clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET(request) {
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

    await connectDB();
    let user = await User.findById(userId);

    // ✅ FIX: Auto-create user if doesn't exist
    if (!user) {
      console.log("User not found in database, creating from Clerk data");

      try {
        const clerkUser = await clerkClient.users.getUser(userId);

        user = await User.create({
          _id: userId,
          name: `${clerkUser.firstName || ""} ${
            clerkUser.lastName || ""
          }`.trim(),
          email: clerkUser.emailAddresses[0].emailAddress,
          imageUrl: clerkUser.imageUrl || "",
          cartItems: {},
        });

        console.log("User created successfully in database");
      } catch (createError) {
        console.error("Error creating user:", createError);
        return NextResponse.json(
          {
            success: false,
            message: "User not found and could not be created",
          },
          { status: 404 }
        );
      }
    }

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("User Data API Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error.message,
      },
      { status: 500 }
    );
  }
}
