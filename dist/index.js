import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import OpenAI from "openai";
import dotenv from "dotenv";
dotenv.config();
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});
const typeDefs = `#graphql
  type Message {
    role: String
    content: String
  }

  type Query {
    _: String
  }

  type Mutation {
    chat(userMessage: String!): Message
  }
`;
const resolvers = {
    Mutation: {
        chat: async (_, { userMessage }) => {
            const response = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: "You are a helpful assistant." },
                    { role: "user", content: userMessage },
                ],
            });
            return {
                role: "assistant",
                content: response.choices[0].message.content,
            };
        },
    },
};
async function startServer() {
    const server = new ApolloServer({ typeDefs, resolvers });
    const { url } = await startStandaloneServer(server, {
        listen: { port: 4000 },
    });
    console.log(`🚀 Server ready at: ${url}`);
}
startServer();
