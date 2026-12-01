import { builder } from "../../graphql/builder";

export const AddressInput = builder.inputType("AddressInput", {
  fields: (t) => ({
    street1: t.string({ required: true }),
    street2: t.string(),
    city: t.string({ required: true }),
    zipCode: t.string({ required: true }),
    country: t.string({ required: true }),
  }),
});

export const UserType = builder.prismaObject("User", {
  fields: (t) => ({
    id: t.exposeInt("id"),
    name: t.exposeString("name"),
    email: t.exposeString("email"),
    accounts: t.exposeStringList("accounts"),
    address: t.relation("address", { nullable: true }),
    trades: t.relation("trades"),
  }),
});

export const AddressType = builder.prismaObject("Address", {
  fields: (t) => ({
    id: t.exposeInt("id"),
    street1: t.exposeString("street1"),
    street2: t.exposeString("street2", { nullable: true }),
    city: t.exposeString("city"),
    zipCode: t.exposeString("zipCode"),
    country: t.exposeString("country"),
  }),
});

export const LoginPayload = builder
  .objectRef<{ token: string; userId: number; email: string }>("LoginPayload")
  .implement({
    fields: (t) => ({
      token: t.exposeString("token"),
      userId: t.exposeInt("userId"),
      email: t.exposeString("email"),
    }),
  });
