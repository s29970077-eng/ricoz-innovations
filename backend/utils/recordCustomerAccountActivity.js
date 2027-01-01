const CustomerAccountActivity = require(
  "../models/CustomerAccountActivity"
);

async function recordCustomerAccountActivity({
  customer,
  action,
  previousValue = "",
  newValue = ""
}) {
  try {
    await CustomerAccountActivity.create({
      customer,
      action,
      previousValue,
      newValue
    });

    return true;
  } catch (error) {
    console.error(
      "Customer account activity logging error:",
      error.message
    );

    return false;
  }
}

module.exports = recordCustomerAccountActivity;
