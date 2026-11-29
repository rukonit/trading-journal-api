import "dotenv/config";
import {
  CommodityType,
  EventType,
  PrismaClient,
} from "../generated/prisma";

const prisma = new PrismaClient();

const sampleUsers = [
  { name: "Alex Morgan", email: "alex.morgan@example.test" },
  { name: "Jordan Lee", email: "jordan.lee@example.test" },
  { name: "Taylor Rivera", email: "taylor.rivera@example.test" },
  { name: "Casey Patel", email: "casey.patel@example.test" },
  { name: "Riley Chen", email: "riley.chen@example.test" },
  { name: "Avery Brooks", email: "avery.brooks@example.test" },
  { name: "Morgan Kim", email: "morgan.kim@example.test" },
  { name: "Quinn Davis", email: "quinn.davis@example.test" },
  { name: "Jamie Wilson", email: "jamie.wilson@example.test" },
  { name: "Drew Thompson", email: "drew.thompson@example.test" },
];

const symbols = [
  { account: "Main Brokerage", currency: "USD", commodityType: CommodityType.EQUITY },
  { account: "Retirement", currency: "USD", commodityType: CommodityType.EQUITY },
  { account: "Forex", currency: "EUR", commodityType: CommodityType.FOREX },
  { account: "Options", currency: "USD", commodityType: CommodityType.OPTION },
  { account: "Crypto", currency: "USD", commodityType: CommodityType.CRYPTO },
];

const events = [
  EventType.BUY,
  EventType.SELL,
  EventType.SHORT,
  EventType.COVER,
  EventType.DIVIDEND,
];

export async function seedDatabase() {
  return prisma.$transaction(async (transaction) => {
    const [userCount, tradeCount] = await Promise.all([
      transaction.user.count(),
      transaction.trade.count(),
    ]);

    if (userCount > 0 || tradeCount > 0) {
      return { seeded: false, userCount, tradeCount };
    }

    await transaction.user.createMany({
      data: sampleUsers.map((user, index) => ({
        ...user,
        accounts: index % 2 === 0
          ? ["Main Brokerage", "Retirement"]
          : ["Main Brokerage"],
      })),
    });

    await transaction.trade.createMany({
      data: sampleUsers.flatMap((user, userIndex) =>
        Array.from({ length: 10 }, (_, tradeIndex) => {
          const sample = symbols[(userIndex + tradeIndex) % symbols.length];

          return {
            account: sample.account,
            executedAt: new Date(
              Date.UTC(2025, tradeIndex, 1 + userIndex, 12)
            ),
            currency: sample.currency,
            type: 1,
            commodityType: sample.commodityType,
            eventType: events[tradeIndex % events.length],
            quantity: 1 + ((userIndex + tradeIndex) % 25),
            price: Number((25 + userIndex * 12.5 + tradeIndex * 3.75).toFixed(2)),
            commission: 1,
            fee: 0.25,
            email: user.email,
            source: "sample-seed",
          };
        })
      ),
    });

    return {
      seeded: true,
      userCount: sampleUsers.length,
      tradeCount: sampleUsers.length * 10,
    };
  });
}

async function main() {
  const result = await seedDatabase();

  if (!result.seeded) {
    console.log(
      `Seed skipped: database is not empty (${result.userCount} users, ${result.tradeCount} trades).`
    );
    return;
  }

  console.log(
    `Seeded ${result.userCount} users and ${result.tradeCount} trades.`
  );
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
