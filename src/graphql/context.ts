import { AppError } from "../utils/error/AppError";

export type AuthenticatedUser = {
  id: number;
  email: string;
};

export type GraphQLContext = {
  user: AuthenticatedUser | null;
};

export function requireAuthenticatedUser(
  context: GraphQLContext
): AuthenticatedUser {
  if (!context.user) {
    throw new AppError("Authentication required", 401);
  }

  return context.user;
}
