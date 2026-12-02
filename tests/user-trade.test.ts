import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { graphql, GraphQLObjectType } from "graphql";
import type { GraphQLSchema } from "graphql";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { PrismaClient } from "../generated/prisma";

let prisma: PrismaClient;
let schema: GraphQLSchema;

before(async () => {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl) {
    throw new Error(
      "Set TEST_DATABASE_URL to a migrated test database before running tests."
    );
  }

  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.JWT_SECRET ??= "integration-test-jwt-secret-at-least-32-bytes";

  const [{ default: prismaClient }, { schema: graphqlSchema }] =
    await Promise.all([
      import("../src/lib/prisma"),
      import("../src/graphql/schema"),
    ]);

  prisma = prismaClient;
  schema = graphqlSchema;
});

after(async () => {
  await prisma?.$disconnect();
});

test("a user can have multiple related trades", async () => {
  const email = `user-trade-${randomUUID()}@example.test`;
  const otherEmail = `other-user-${randomUUID()}@example.test`;
  const firstAccount = `account-${randomUUID()}`;
  const secondAccount = `account-${randomUUID()}`;
  const otherAccount = `account-${randomUUID()}`;

  try {
    const createUserResult = await graphql({
      schema,
      contextValue: {},
      source: `
        mutation CreateUser($email: String!, $password: String!) {
          createUser(name: "Trade Test User", email: $email, password: $password) {
            email
          }
        }
      `,
      variableValues: { email, password: "test-password-123" },
    });

    assert.ifError(createUserResult.errors?.[0]);
    const createdUser = createUserResult.data?.createUser as
      | { email: string }
      | undefined;
    assert.equal(createdUser?.email, email);

    const storedUser = await prisma.user.findUniqueOrThrow({
      where: { email },
    });
    const ownerContext = {
      user: {
        id: storedUser.id,
        email,
      },
    };
    assert.notEqual(storedUser.password, "test-password-123");
    assert.equal(
      await bcrypt.compare("test-password-123", storedUser.password),
      true
    );
    const userType = schema.getType("User");
    assert.ok(userType instanceof GraphQLObjectType);
    assert.equal("password" in userType.getFields(), false);

    const loginResult = await graphql({
      schema,
      contextValue: {},
      source: `
        mutation Login($email: String!, $password: String!) {
          login(email: $email, password: $password) {
            token
            userId
            email
          }
        }
      `,
      variableValues: { email, password: "test-password-123" },
    });

    assert.ifError(loginResult.errors?.[0]);
    const loginPayload = loginResult.data?.login as
      | { token: string; userId: number; email: string }
      | undefined;
    assert.ok(loginPayload?.token);
    assert.equal(loginPayload?.email, email);
    const decodedToken = jwt.verify(
      loginPayload!.token,
      process.env.JWT_SECRET!
    ) as jwt.JwtPayload;
    assert.equal(decodedToken.sub, String(storedUser.id));
    assert.equal(decodedToken.email, email);
    assert.equal(decodedToken.iss, "trading-journal-api");

    const invalidLoginResult = await graphql({
      schema,
      contextValue: {},
      source: `
        mutation Login($email: String!, $password: String!) {
          login(email: $email, password: $password) {
            token
          }
        }
      `,
      variableValues: { email, password: "wrong-password" },
    });
    assert.equal(
      invalidLoginResult.errors?.[0]?.message,
      "Invalid email or password"
    );

    const createTradesResult = await graphql({
      schema,
      contextValue: ownerContext,
      source: `
        mutation CreateTrades(
          $firstDate: DateTime!
          $secondDate: DateTime!
        ) {
          first: createTrade(
            account: "${firstAccount}"
            executedAt: $firstDate
            currency: "USD"
            type: 1
            commodityType: EQUITY
            eventType: BUY
            quantity: 1
            price: 10
            commission: 0
            fee: 0
            email: "${otherEmail}"
            source: "test"
          ) {
            user { email }
          }
          second: createTrade(
            account: "${secondAccount}"
            executedAt: $secondDate
            currency: "USD"
            type: 1
            commodityType: EQUITY
            eventType: BUY
            quantity: 2
            price: 20
            commission: 0
            fee: 0
            email: "${otherEmail}"
            source: "test"
          ) {
            user { email }
          }
        }
      `,
      variableValues: {
        firstDate: "2026-01-01T12:00:00.000Z",
        secondDate: "2026-01-02T12:00:00.000Z",
      },
    });

    assert.ifError(createTradesResult.errors?.[0]);
    const createdTrades = createTradesResult.data as
      | {
          first: { user: { email: string } };
          second: { user: { email: string } };
        }
      | null;
    assert.equal(createdTrades?.first.user.email, email);
    assert.equal(createdTrades?.second.user.email, email);

    const otherUserResult = await graphql({
      schema,
      contextValue: {},
      source: `
        mutation CreateUser($email: String!, $password: String!) {
          createUser(name: "Other Test User", email: $email, password: $password) {
            email
          }
        }
      `,
      variableValues: { email: otherEmail, password: "test-password-123" },
    });
    assert.ifError(otherUserResult.errors?.[0]);
    const otherUser = await prisma.user.findUniqueOrThrow({
      where: { email: otherEmail },
    });

    const otherTradeResult = await graphql({
      schema,
      contextValue: { user: { id: otherUser.id, email: otherEmail } },
      source: `
        mutation {
          createTrade(
            account: "${otherAccount}"
            executedAt: "2026-01-03T12:00:00.000Z"
            currency: "USD"
            type: 1
            commodityType: EQUITY
            eventType: BUY
            quantity: 1
            price: 30
            commission: 0
            fee: 0
            email: "${email}"
            source: "test"
          ) {
            id
          }
        }
      `,
    });
    assert.ifError(otherTradeResult.errors?.[0]);

    const usersResult = await graphql({
      schema,
      contextValue: ownerContext,
      source: `
        query {
          users {
            email
            trades {
              account
              user { email }
            }
          }
        }
      `,
    });

    assert.ifError(usersResult.errors?.[0]);
    const users = usersResult.data?.users as
      | Array<{
          email: string;
          trades: Array<{ account: string; user: { email: string } }>;
        }>
      | undefined;
    assert.ok(users);
    const user = users?.find((candidate) => candidate.email === email);

    assert.ok(user, "created user should be returned by the users query");
    assert.equal(users.length, 1, "users query should only return the caller");
    assert.deepEqual(
      user.trades.map((trade) => trade.account).sort(),
      [firstAccount, secondAccount].sort()
    );
    assert.ok(user.trades.every((trade) => trade.user.email === email));

    const tradesResult = await graphql({
      schema,
      contextValue: ownerContext,
      source: `
        query {
          trades {
            account
            email
          }
        }
      `,
    });
    assert.ifError(tradesResult.errors?.[0]);
    const trades = tradesResult.data?.trades as
      | Array<{ account: string; email: string }>
      | undefined;
    assert.deepEqual(
      trades?.map((trade) => trade.account).sort(),
      [firstAccount, secondAccount].sort()
    );
    assert.ok(trades?.every((trade) => trade.email === email));

    const unauthenticatedResult = await graphql({
      schema,
      contextValue: { user: null },
      source: "{ trades { id } }",
    });
    assert.equal(
      unauthenticatedResult.errors?.[0]?.message,
      "Authentication required"
    );

    const unauthenticatedUsersResult = await graphql({
      schema,
      contextValue: { user: null },
      source: "{ users { email } }",
    });
    assert.equal(
      unauthenticatedUsersResult.errors?.[0]?.message,
      "Authentication required"
    );

    const unauthenticatedCreateResult = await graphql({
      schema,
      contextValue: { user: null },
      source: `
        mutation {
          createTrade(
            account: "unauthenticated"
            executedAt: "2026-01-04T12:00:00.000Z"
            currency: "USD"
            type: 1
            commodityType: EQUITY
            eventType: BUY
            quantity: 1
            price: 10
            commission: 0
            fee: 0
            source: "test"
          ) {
            id
          }
        }
      `,
    });
    assert.equal(
      unauthenticatedCreateResult.errors?.[0]?.message,
      "Authentication required"
    );

    const spoofedEmailResult = await graphql({
      schema,
      contextValue: ownerContext,
      source: `{ getTradesByUserAccountIdAndEmail(account: "${otherAccount}", email: "${otherEmail}") { id } }`,
    });
    assert.ifError(spoofedEmailResult.errors?.[0]);
    assert.deepEqual(spoofedEmailResult.data?.getTradesByUserAccountIdAndEmail, []);
  } finally {
    await prisma.trade.deleteMany({ where: { email } });
    await prisma.trade.deleteMany({ where: { email: otherEmail } });
    await prisma.user.deleteMany({ where: { email } });
    await prisma.user.deleteMany({ where: { email: otherEmail } });
  }
});
