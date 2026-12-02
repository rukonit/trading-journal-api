import { builder } from "../../graphql/builder";
import { validateSchema } from "../../utils/validateSchema";
import {
  createTrade,
  getTrades,
  getTradesByUserAccountIdAndEmail,
} from "./trade.service";
import { createTradeSchema } from "./trade.schema";
import { CommodityTypeEnum, EventTypeEnum } from "./trade.type";
import { handlePrismaError } from "../../utils/error/handlePrismaError";
import { AppError } from "../../utils/error/AppError";
import { requireAuthenticatedUser } from "../../graphql/context";

builder.queryFields((t) => ({
  trades: t.prismaField({
    type: ["Trade"],
    resolve: (query, _root, _args, context) =>
      getTrades(requireAuthenticatedUser(context).email, query),
  }),
  getTradesByUserAccountIdAndEmail: t.prismaField({
    type: ["Trade"],
    args: {
      account: t.arg.string({ required: true }),
      email: t.arg.string(),
    },
    resolve: (query, _root, args, context) =>
      getTradesByUserAccountIdAndEmail(
        args.account,
        requireAuthenticatedUser(context).email,
        query
      ),
  }),
}));

builder.mutationField("createTrade", (t) =>
  t.prismaField({
    type: "Trade",
    args: {
      account: t.arg.string({ required: true }),
      executedAt: t.arg({ type: "DateTime", required: true }),
      currency: t.arg.string({ required: true }),
      type: t.arg.int({ required: true }),
      commodityType: t.arg({ type: CommodityTypeEnum, required: true }),
      eventType: t.arg({ type: EventTypeEnum, required: true }),
      quantity: t.arg.int({ required: true }),
      price: t.arg.float({ required: true }),
      commission: t.arg.float({ required: true }),
      fee: t.arg.float({ required: true }),
      email: t.arg.string(),
      source: t.arg.string({ required: true }),
    },
    resolve: (query, _root, args, context) => {
      const user = requireAuthenticatedUser(context);

      return validateSchema(createTradeSchema, args)
        .asyncAndThen((data) => createTrade(data, user.email, query))
        .match(
          (trade) => trade,
          (error) => {
            if (error instanceof AppError) {
              throw error;
            }
            throw handlePrismaError(error);
          }
        );
    },
  })
);
