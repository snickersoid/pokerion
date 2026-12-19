import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "./prisma";
import { authConfig } from "./auth.config";

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        name: { label: "Name", type: "text" },
      },
      async authorize(credentials) {
        const name = (credentials?.name as string)?.trim();
        if (!name || name.length < 2) return null;

        let user = await prisma.user.findFirst({
          where: { name: { equals: name, mode: "insensitive" } },
        });

        if (!user) {
          user = await prisma.user.create({
            data: {
              name,
              email: `${name.toLowerCase().replace(/\s+/g, ".")}@pokerion.local`,
              passwordHash: "none",
              platformPoints: 0,
              globalChips: 1000,
              rating: 1000,
            },
          });
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
        };
      },
    }),
  ],
});
