"use client";
import React, { useEffect, useState } from "react";
import { assets, orderDummyData } from "@/assets/assets";
import Image from "next/image";
import { useAppContext } from "@/context/AppContext";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import Loading from "@/components/Loading";
import axios from "axios";
import toast from "react-hot-toast";

const MyOrders = () => {
  const { currency, getToken, user } = useAppContext();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  const fetchOrders = async () => {
    try {
      if (!user) {
        setLoading(false);
        return;
      }

      const token = await getToken();
      
      if (!token) {
        toast.error("Authentication failed. Please login again.");
        setLoading(false);
        return;
      }

      const { data } = await axios.get("/api/order/list", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.success) {
        setOrders(data.orders.reverse());
        setLoading(false);
      } else {
        toast.error(data.message);
        setLoading(false);
      }
    } catch (error) {
      if (error.response?.status === 401 && retryCount < 2) {
        // Retry up to 2 times for authentication errors (session might be restoring)
        setRetryCount(prev => prev + 1);
        setTimeout(() => {
          fetchOrders();
        }, 1000);
        return;
      }
      
      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
      } else {
        toast.error(error.message || "Failed to fetch orders");
      }
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      // Reset retry count when user changes
      setRetryCount(0);
      // Add a small delay to ensure user is fully authenticated
      const timer = setTimeout(() => {
        fetchOrders();
      }, 500); // Increased delay for better session restoration
      return () => clearTimeout(timer);
    } else {
      setLoading(false);
    }
  }, [user]);

  return (
    <>
      <Navbar />
      <div className="flex flex-col justify-between px-6 md:px-16 lg:px-32 py-6 min-h-screen">
        <div className="space-y-5">
          <h2 className="text-lg font-medium mt-6">My Orders</h2>
          {loading ? (
            <Loading />
          ) : (
            <div className="max-w-5xl border-t border-gray-300 text-sm">
              {orders && orders.length > 0 ? (
                orders.map((order, index) => (
                  <div
                    key={order._id || index}
                    className="flex flex-col md:flex-row gap-5 justify-between p-5 border-b border-gray-300"
                  >
                    <div className="flex-1 flex gap-5 max-w-80">
                      <Image
                        className="max-w-16 max-h-16 object-cover"
                        src={assets.box_icon}
                        alt="box_icon"
                      />
                      <p className="flex flex-col gap-3">
                        <span className="font-medium text-base">
                          {order.items && order.items.length > 0
                            ? order.items
                                .map((item) => {
                                  const productName =
                                    item.product?.name || "Product unavailable";
                                  return `${productName} x ${item.quantity}`;
                                })
                                .join(", ")
                            : "No items found"}
                        </span>
                        <span>Items : {order.items?.length || 0}</span>
                      </p>
                    </div>
                    <div>
                      <p>
                        <span className="font-medium">
                          {order.address?.fullName || "Name not available"}
                        </span>
                        <br />
                        <span>
                          {order.address?.area || "Area not available"}
                        </span>
                        <br />
                        <span>
                          {order.address?.city && order.address?.state
                            ? `${order.address.city}, ${order.address.state}`
                            : "Location not available"}
                        </span>
                        <br />
                        <span>
                          {order.address?.phoneNumber || "Phone not available"}
                        </span>
                      </p>
                    </div>
                    <p className="font-medium my-auto">
                      {currency}
                      {order.amount || 0}
                    </p>
                    <div>
                      <p className="flex flex-col">
                        <span>Method : {order.paymentMethod || "COD"}</span>
                        <span>
                          Date :{" "}
                          {order.date
                            ? new Date(order.date).toLocaleDateString()
                            : "Date not available"}
                        </span>
                        <span>
                          Payment : Paid
                        </span>
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10">
                  <p className="text-gray-500">No orders found</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
};

export default MyOrders;
