import express from "express";
import { ApolloServer } from "@apollo/server";
import { schema } from "./graphql/schema";
import { expressMiddleware } from "@as-integrations/express4";
import { AppError } from "./utils/error/AppError";
import { GraphQLError } from "graphql/error";
import { verifyAccessToken } from "./modules/user/jwt";

const app = express();

app.use(express.json());

const server = new ApolloServer({
  schema,
  introspection: true,
  formatError: (_, error) => {
    console.log("GraphQL Error:", error);

    if (error instanceof Error && 'originalError' in error) {
      const originalError = error.originalError;

      if (originalError instanceof AppError) {
        return new GraphQLError(originalError.message, {
          extensions: {
            code: originalError.statusCode.toString(),
            http: {
              status: originalError.statusCode,
            },
          },
        });
      }
    }

    return new GraphQLError("Internal server error", {
      extensions: {
        code: "INTERNAL_SERVER_ERROR",
        http: {
          status: 500,
        },
      },
    });
  },
});

export async function startServer() {
  await server.start();

  app.use(
    "/graphql",
    expressMiddleware(server, {
      context: async ({ req }) => {
        const authorization = req.headers.authorization;
        const match = authorization?.match(/^Bearer\s+(\S+)$/i);

        return {
          user: match ? verifyAccessToken(match[1]) : null,
        };
      },
    })
  );

  app.listen({ port: 4000 }, () =>
    console.log(`Server ready at http://localhost:4000/graphql`)
  );
}
