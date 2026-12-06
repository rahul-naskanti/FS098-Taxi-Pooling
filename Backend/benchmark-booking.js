process.env.NODE_ENV = "test";
process.env.JWT_SECRET = require("crypto")
    .randomBytes(32).toString("hex");

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const assert = require("node:assert/strict");
const { performance } = require("node:perf_hooks");

const app = require("./src/app");
const Ride = require("./src/models/Ride");
const Booking = require("./src/models/Booking");
const Payment = require("./src/models/Payment");
const User = require("./src/models/User");
const Driver = require("./src/models/Driver");

const MONGO_URI =
    "mongodb://127.0.0.1:27018/taxi_benchmark?replicaSet=taxiRS";

const REQUESTS = 100;
const SEATS = 5;

async function benchmark() {

    await mongoose.connect(MONGO_URI);

    assert.equal(
        mongoose.connection.name,
        "taxi_benchmark"
    );

    console.log("Benchmark database connected");

    // Ensure database indexes are ready
    await Promise.all([
        Ride.init(),
        Booking.init(),
        Payment.init(),
        User.init(),
        Driver.init()
    ]);

    const runId = Date.now();

    // Create a synthetic driver
    const driver = await Driver.create({
        fullName: "Benchmark Driver",
        email: `driver${runId}@example.com`,
        phone: "9000000000",
        password: "BenchmarkTest123",
        vehicleName: "Test Vehicle",
        vehicleNumber: "TEST1234",
        licenseNumber: "TESTLICENSE",
        availableSeats: SEATS,
        isVerified: true,
        verificationStatus: "verified"
    });

    // Create 100 synthetic passengers
    const passengers = await User.insertMany(
        Array.from({ length: REQUESTS }, (_, i) => ({
            fullName: `Passenger ${i + 1}`,
            email: `bench${runId}_${i}@example.com`,
            phone: String(9100000000 + i),
            password: "benchmark-only",
            role: "passenger"
        }))
    );

    // Create a ride with only 5 seats
    const ride = await Ride.create({
        driver: driver._id,
        pickupLocation: "Test Pickup",
        dropLocation: "Test Destination",
        departureDate: new Date(Date.now() + 86400000)
            .toISOString().slice(0, 10),
        departureTime: "10:00",
        availableSeats: SEATS,
        pricePerSeat: 100,
        vehicleType: "SUV",
        status: "active"
    });

    console.log("Passengers created:", passengers.length);
    console.log("Initial available seats:", SEATS);
    console.log("\nStarting concurrent booking test...\n");

    const tokens = passengers.map(passenger =>
        jwt.sign(
            {
                id: passenger._id.toString(),
                role: "passenger"
            },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        )
    );

    // Send all booking requests concurrently
    const start = performance.now();

    const results = await Promise.allSettled(
        tokens.map((token, i) =>
            request(app)
                .post(`/api/rides/${ride._id}/join`)
                .set("Authorization", `Bearer ${token}`)
                .set(
                    "X-Idempotency-Key",
                    `benchmark-${runId}-${i}`
                )
                .send({})
        )
    );

    const elapsed = performance.now() - start;

    const responses = results
        .filter(r => r.status === "fulfilled")
        .map(r => r.value);

    const successful = responses.filter(
        r => r.status === 200 &&
             r.body.success === true
    ).length;

    const capacityRejected = responses.filter(
        r => r.status === 400 &&
        /no available seats|filled up/i.test(
            r.body.message || ""
        )
    ).length;

    const unexpectedFailures =
        REQUESTS - successful - capacityRejected;

    // Verify the actual database records
    const finalRide = await Ride.findById(ride._id);

    const bookings = await Booking.find({
        ride: ride._id
    });

    const payments = await Payment.find({
        booking: {
            $in: bookings.map(b => b._id)
        }
    });

    const bookedSeats = bookings.reduce(
        (sum, booking) => sum + booking.seatsBooked,
        0
    );

    const overbookings = Math.max(
        0,
        bookedSeats - SEATS
    );

    const paymentCounts = new Map();

    for (const payment of payments) {
        const id = payment.booking.toString();

        paymentCounts.set(
            id,
            (paymentCounts.get(id) || 0) + 1
        );
    }

    const consistency =
        bookedSeats + finalRide.availableSeats === SEATS &&
        finalRide.passengers.length === bookedSeats &&
        new Set(bookings.map(b => String(b.passenger))).size
            === bookings.length &&
        bookings.every(
            b => paymentCounts.get(String(b._id)) === 1
        ) &&
        payments.length === bookings.length &&
        successful === bookings.length;

    console.log("\n===== BENCHMARK RESULTS =====\n");

    console.table({
        "Concurrent requests": REQUESTS,
        "Initial seats": SEATS,
        "Successful bookings": successful,
        "Capacity rejections": capacityRejected,
        "Unexpected failures": unexpectedFailures,
        "Booking records": bookings.length,
        "Payment records": payments.length,
        "Available seats": finalRide.availableSeats,
        "Remaining seats field": finalRide.remainingSeats,
        "Overbookings": overbookings,
        "Database consistency": consistency,
        "Execution time (ms)": elapsed.toFixed(2)
    });

    const errors = {};

    for (const response of responses) {
        if (response.status !== 200) {
            const key = `${response.status}: ${
                response.body.message || "Unknown error"
            }`;

            errors[key] = (errors[key] || 0) + 1;
        }
    }

    console.log("\nRejected response breakdown:");
    console.table(errors);

    assert.equal(successful, SEATS);
    assert.equal(capacityRejected, REQUESTS - SEATS);
    assert.equal(unexpectedFailures, 0);
    assert.equal(overbookings, 0);
    assert.equal(finalRide.availableSeats, 0);
    assert.equal(consistency, true);

    console.log("\nCONCURRENCY TEST PASSED");
}

benchmark()
    .catch(error => {
        console.error("Benchmark failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });