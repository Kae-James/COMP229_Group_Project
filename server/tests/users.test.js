// API tests for /api/users, run with Node's built-in test runner (npm test).
// They use an in-memory MongoDB, so the real Atlas database is never touched.
process.env.JWT_SECRET = "test-secret";

const { describe, test, before, after, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../app");
const User = require("../models/user.model");
const Workout = require("../models/workout.model");

const PASSWORD = "Password123!";
let mongo;

// Registers a user through the real auth route and returns { token, user }.
async function register(name, email) {
  const res = await request(app).post("/api/auth/register").send({ name, email, password: PASSWORD });
  assert.equal(res.status, 201);
  return res.body;
}

// Creates an admin directly (registration always makes regular users), then logs in.
async function createAdmin() {
  await register("Admin", "admin@test.com");
  await User.updateOne({ email: "admin@test.com" }, { role: "admin" });
  const res = await request(app).post("/api/auth/login").send({ email: "admin@test.com", password: PASSWORD });
  return res.body;
}

const login = (email) => request(app).post("/api/auth/login").send({ email, password: PASSWORD });
const auth = (token) => ({ Authorization: `Bearer ${token}` });

before(async () => {
  mongo = await MongoMemoryServer.create(); // first run downloads a MongoDB binary
  await mongoose.connect(mongo.getUri());
});

// Clear documents between tests but keep indexes (such as the unique email index).
afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe("GET /api/users/:id", () => {
  test("a regular user can read their own profile, without the password", async () => {
    const { token, user } = await register("Alice", "alice@test.com");

    const res = await request(app).get(`/api/users/${user._id}`).set(auth(token));

    assert.equal(res.status, 200);
    assert.equal(res.body.name, "Alice");
    assert.equal(res.body.email, "alice@test.com");
    assert.equal(res.body.role, "user");
    assert.ok(res.body.createdAt, "createdAt is returned for 'Date joined'");
    assert.equal(res.body.password, undefined);
  });

  test("a regular user cannot read someone else's profile", async () => {
    const alice = await register("Alice", "alice@test.com");
    const bob = await register("Bob", "bob@test.com");

    const res = await request(app).get(`/api/users/${bob.user._id}`).set(auth(alice.token));

    assert.equal(res.status, 403);
  });

  test("an admin can read any profile", async () => {
    const admin = await createAdmin();
    const bob = await register("Bob", "bob@test.com");

    const res = await request(app).get(`/api/users/${bob.user._id}`).set(auth(admin.token));

    assert.equal(res.status, 200);
    assert.equal(res.body.email, "bob@test.com");
  });

  test("requests without a token are rejected", async () => {
    const { user } = await register("Alice", "alice@test.com");

    const res = await request(app).get(`/api/users/${user._id}`);

    assert.equal(res.status, 401);
  });

  test("a malformed id returns 400", async () => {
    const admin = await createAdmin();

    const res = await request(app).get("/api/users/not-an-id").set(auth(admin.token));

    assert.equal(res.status, 400);
  });
});

describe("PUT /api/users/:id", () => {
  test("a regular user can update their own name and email", async () => {
    const { token, user } = await register("Alice", "alice@test.com");

    const res = await request(app)
      .put(`/api/users/${user._id}`)
      .set(auth(token))
      .send({ name: "  Alice Smith ", email: " Alice.Smith@Test.com " });

    assert.equal(res.status, 200);
    assert.equal(res.body.name, "Alice Smith");
    assert.equal(res.body.email, "alice.smith@test.com");
    assert.equal(res.body.password, undefined);

    // The change is saved, and the user can log in with the new email.
    assert.equal((await login("alice.smith@test.com")).status, 200);
  });

  test("a regular user cannot update someone else's profile", async () => {
    const alice = await register("Alice", "alice@test.com");
    const bob = await register("Bob", "bob@test.com");

    const res = await request(app)
      .put(`/api/users/${bob.user._id}`)
      .set(auth(alice.token))
      .send({ name: "Hacked" });

    assert.equal(res.status, 403);
    assert.equal((await User.findById(bob.user._id)).name, "Bob");
  });

  test("a regular user cannot make themselves an admin", async () => {
    const { token, user } = await register("Alice", "alice@test.com");

    const res = await request(app).put(`/api/users/${user._id}`).set(auth(token)).send({ role: "admin" });

    assert.equal(res.status, 403);
    assert.equal((await User.findById(user._id)).role, "user");
  });

  test("an invalid email is rejected", async () => {
    const { token, user } = await register("Alice", "alice@test.com");

    const res = await request(app).put(`/api/users/${user._id}`).set(auth(token)).send({ email: "not-an-email" });

    assert.equal(res.status, 400);
  });

  test("an empty name is rejected", async () => {
    const { token, user } = await register("Alice", "alice@test.com");

    const res = await request(app).put(`/api/users/${user._id}`).set(auth(token)).send({ name: "   " });

    assert.equal(res.status, 400);
  });

  test("an email already used by another account is rejected", async () => {
    const alice = await register("Alice", "alice@test.com");
    await register("Bob", "bob@test.com");

    const res = await request(app)
      .put(`/api/users/${alice.user._id}`)
      .set(auth(alice.token))
      .send({ email: "BOB@test.com" });

    assert.equal(res.status, 400);
    assert.equal(res.body.message, "Email is already in use");
  });

  test("the password cannot be changed through this route", async () => {
    const { token, user } = await register("Alice", "alice@test.com");

    await request(app)
      .put(`/api/users/${user._id}`)
      .set(auth(token))
      .send({ name: "Alice", password: "new-password" });

    assert.equal((await login("alice@test.com")).status, 200);
  });

  test("an admin can change a user's role", async () => {
    const admin = await createAdmin();
    const bob = await register("Bob", "bob@test.com");

    const res = await request(app)
      .put(`/api/users/${bob.user._id}`)
      .set(auth(admin.token))
      .send({ role: "admin" });

    assert.equal(res.status, 200);
    assert.equal(res.body.role, "admin");
  });
});

describe("GET /api/users and DELETE /api/users/:id (admin only)", () => {
  test("a regular user cannot list users", async () => {
    const { token } = await register("Alice", "alice@test.com");

    const res = await request(app).get("/api/users").set(auth(token));

    assert.equal(res.status, 403);
  });

  test("an admin can list users, without passwords", async () => {
    const admin = await createAdmin();
    await register("Bob", "bob@test.com");

    const res = await request(app).get("/api/users").set(auth(admin.token));

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
    res.body.forEach((u) => assert.equal(u.password, undefined));
  });

  test("a regular user cannot delete an account, even their own", async () => {
    const { token, user } = await register("Alice", "alice@test.com");

    const res = await request(app).delete(`/api/users/${user._id}`).set(auth(token));

    assert.equal(res.status, 403);
    assert.ok(await User.findById(user._id));
  });

  test("deleting a user also deletes their records", async () => {
    const admin = await createAdmin();
    const bob = await register("Bob", "bob@test.com");
    await request(app)
      .post("/api/workouts")
      .set(auth(bob.token))
      .send({ exerciseType: "Running", date: "2026-12-01", durationMinutes: 30, caloriesBurned: 300 })
      .expect(201);

    const res = await request(app).delete(`/api/users/${bob.user._id}`).set(auth(admin.token));

    assert.equal(res.status, 200);
    assert.equal(await User.findById(bob.user._id), null);
    assert.equal(await Workout.countDocuments({ owner: bob.user._id }), 0);
  });
});
