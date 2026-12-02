import { builder } from "../../graphql/builder";
import { validateSchema } from "../../utils/validateSchema";
import { createUserSchema, loginSchema } from "./user.schema";
import { authenticateUser, createUser, getUsers } from "./user.service";
import { AppError } from "../../utils/error/AppError";
import { handlePrismaError } from "../../utils/error/handlePrismaError";
import { AddressInput, LoginPayload } from "./user.type";
import { createAccessToken } from "./jwt";
import { requireAuthenticatedUser } from "../../graphql/context";

builder.queryField("users", (t) =>
  t.prismaField({
    type: ["User"],
    resolve: (query, _root, _args, context) =>
      getUsers(requireAuthenticatedUser(context).id, query),
  })
);

builder.mutationField("createUser", (t) =>
  t.prismaField({
    type: "User",
    args: {
      name: t.arg.string({ required: true }),
      email: t.arg.string({ required: true }),
      password: t.arg.string({ required: true }),
      accounts: t.arg.stringList(),
      address: t.arg({ type: AddressInput }),
    },
    resolve: (query, _root, args) =>
      validateSchema(createUserSchema, args)
        .asyncAndThen((data) => createUser(data, query))
        .match(
          (user) => user,
          (error) => {
            if (error instanceof AppError) {
              throw error;
            }
            throw handlePrismaError(error);
          }
        ),
  })
);

builder.mutationField("login", (t) =>
  t.field({
    type: LoginPayload,
    args: {
      email: t.arg.string({ required: true }),
      password: t.arg.string({ required: true }),
    },
    resolve: async (_root, args) => {
      const parsed = validateSchema(loginSchema, args);
      if (parsed.isErr()) {
        throw parsed.error;
      }

      try {
        const user = await authenticateUser(parsed.value);
        if (!user) {
          throw new AppError("Invalid email or password", 401);
        }

        return {
          token: createAccessToken(user),
          userId: user.id,
          email: user.email,
        };
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        throw handlePrismaError(error);
      }
    },
  })
);
