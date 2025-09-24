import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Define the message type
type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

// GraphQL schema
const typeDefs = `#graphql
  type Message {
    role: String
    content: String
  }

  type Query {
    ping: String
  }

  type Mutation {
    chat(userMessage: String!): Message
  }
`;

// Use a Map to store chat history per session
const chatSessions = new Map<string, ChatMessage[]>();

interface ChatArgs {
  userMessage: string;
}

const resolvers = {
  Query: {
    ping: () => "pong",
  },

  Mutation: {
    chat: async (
      _: unknown,
      { userMessage }: ChatArgs,
      context: any
    ): Promise<{ role: string; content: string }> => {
      try {
        console.log("Received message:", userMessage);

        // For now, use a default session ID
        const sessionId = "default";

        // Get or create chat history for this session
        if (!chatSessions.has(sessionId)) {
          chatSessions.set(sessionId, []);
        }

        const chatHistory = chatSessions.get(sessionId)!;

        // Add user message to history
        chatHistory.push({ role: "user", content: userMessage });

        console.log("Calling OpenAI with history length:", chatHistory.length);

        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "You are a helpful medical AI assistant. Provide professional, caring medical guidance while always recommending that serious concerns should be discussed with a healthcare provider in person.",
            },
            ...chatHistory,
          ],
          max_tokens: 500,
          temperature: 0.7,
        });

        const assistantContent = response.choices[0].message?.content;

        if (!assistantContent) {
          throw new Error("No response content from OpenAI");
        }

        const assistantMessage = {
          role: "assistant",
          content: assistantContent,
        };

        // Add assistant message to history
        chatHistory.push({
          role: "assistant",
          content: assistantMessage.content,
        });

        // Keep only last 20 messages to prevent token limit issues
        if (chatHistory.length > 20) {
          chatHistory.splice(0, chatHistory.length - 20);
        }

        console.log("Response generated successfully");
        console.log("Current chat history length:", chatHistory.length);

        return assistantMessage;
      } catch (error) {
        console.error("Error in chat mutation:", error);

        // More detailed error logging
        if (error instanceof Error) {
          console.error("Error message:", error.message);
          console.error("Error stack:", error.stack);
        }

        return {
          role: "assistant",
          content:
            "I apologize, but I'm experiencing technical difficulties. Please try again in a moment.",
        };
      }
    },
  },
};

async function startServer() {
  const server = new ApolloServer({
    typeDefs,
    resolvers,
    introspection: true,
  });

  // IMPORTANT: Bind to all interfaces with host: '0.0.0.0'
  const { url } = await startStandaloneServer(server, {
    listen: {
      port: 4000,
      host: "0.0.0.0", // This allows external connections
    },
    context: async ({ req }) => {
      return { req };
    },
  });

  console.log(`🚀 Server ready at: ${url}`);
  console.log(`📱 Mobile can connect at: http://192.168.29.114:4000`);
  console.log(`🌐 GraphQL Playground: http://192.168.29.114:4000`);

  // Test OpenAI connection on startup
  try {
    console.log("Testing OpenAI connection...");
    const testResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Hello" }],
      max_tokens: 10,
    });
    console.log("✅ OpenAI connection successful");
  } catch (error) {
    console.error("❌ OpenAI connection failed:", error);
  }
}

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
