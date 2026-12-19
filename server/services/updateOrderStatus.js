const Order = require("../models/Order");
const Product = require("../models/Product");
const Payment = require("../models/Payment");

const updateOrderStatus = async (orderId, status) => {
  const order = await Order.findById(orderId);
  if (!order || order.status === status) return order;
  if (order.status === "paid" && status !== "paid") {
    const error = new Error("Paid orders cannot be cancelled or reopened");
    error.status = 409;
    throw error;
  }

  const wasCancelled = order.status === "cancelled";
  const willBeCancelled = status === "cancelled";
  const reservedItems = [];
  const restoredItems = [];

  if (wasCancelled && !willBeCancelled) {
    for (const item of order.items) {
      const reserved = await Product.findOneAndUpdate(
        {
          _id: item.product,
          isActive: true,
          stock: { $gte: item.quantity },
        },
        { $inc: { stock: -item.quantity } },
        { new: true },
      );
      if (!reserved) {
        await Promise.all(
          reservedItems.map((reservedItem) =>
            Product.updateOne(
              { _id: reservedItem.product },
              { $inc: { stock: reservedItem.quantity } },
            ),
          ),
        );
        const error = new Error(`${item.name} is unavailable in the requested quantity`);
        error.status = 409;
        throw error;
      }
      reservedItems.push(item);
    }
  }

  let updatedOrder;
  try {
    updatedOrder = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      { status },
      { new: true, runValidators: true },
    );
  } catch (error) {
    await Promise.all(
      reservedItems.map((item) =>
        Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }),
      ),
    );
    throw error;
  }
  if (!updatedOrder) {
    await Promise.all(
      reservedItems.map((item) =>
        Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }),
      ),
    );
    const error = new Error("Order status changed during this request; retry it");
    error.status = 409;
    throw error;
  }

  if (!wasCancelled && willBeCancelled) {
    try {
      for (const item of order.items) {
        const result = await Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.quantity } },
        );
        if (result.matchedCount) restoredItems.push(item);
      }
    } catch (error) {
      try {
        await Promise.all(
          restoredItems.map((item) =>
            Product.updateOne(
              { _id: item.product },
              { $inc: { stock: -item.quantity } },
            ),
          ),
        );
        await Order.updateOne(
          { _id: updatedOrder._id, status },
          { $set: { status: order.status } },
        );
      } catch (rollbackError) {
        console.error("Order cancellation rollback failed:", rollbackError.message);
        const rollbackFailure = new Error(
          "Order cancellation and inventory rollback failed; administrator attention is required",
        );
        rollbackFailure.status = 500;
        throw rollbackFailure;
      }
      throw error;
    }
  }

  if (order.payment) {
    const paymentStatus = status === "paid" ? "paid" :
      status === "cancelled" ? "cancelled" : "pending";
    try {
      const result = await Payment.updateOne(
        { _id: order.payment, order: order._id },
        { $set: { status: paymentStatus } },
      );
      if (!result.matchedCount) {
        throw new Error("The order payment record could not be found");
      }
    } catch (error) {
      try {
        if (wasCancelled && !willBeCancelled) {
          await Promise.all(
            reservedItems.map((item) =>
              Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }),
            ),
          );
        }
        if (!wasCancelled && willBeCancelled) {
          await Promise.all(
            restoredItems.map((item) =>
              Product.updateOne({ _id: item.product }, { $inc: { stock: -item.quantity } }),
            ),
          );
        }
        await Order.updateOne(
          { _id: updatedOrder._id, status },
          { $set: { status: order.status } },
        );
      } catch (rollbackError) {
        console.error("Payment status rollback failed:", rollbackError.message);
        const rollbackFailure = new Error(
          "Payment status update failed and order rollback requires administrator attention",
        );
        rollbackFailure.status = 500;
        throw rollbackFailure;
      }
      throw error;
    }
  }

  return updatedOrder;
};

module.exports = updateOrderStatus;
