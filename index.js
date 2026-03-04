const { ApolloServer, gql } = require('apollo-server');
const { v4: uuidv4 } = require('uuid');

// In-memory data stores
const wallets = new Map();
const transactions = new Map();
const portfolios = new Map();
const holdings = new Map();
const alerts = new Map();
const users = new Map([
  ['1', { id: '1', name: 'Test User', email: 'test@example.com', kycVerified: false }]
]);

// Mock current prices (in USD)
const getCurrentPrice = (cryptoType) => {
  const prices = { bitcoin: 50000, ethereum: 3000, litecoin: 100 };
  return prices[cryptoType.toLowerCase()] || 0;
};

// GraphQL Schema
const typeDefs = gql`
  type Query {
    wallet(address: String!): Wallet
    wallets(userId: ID): [Wallet!]!
    portfolio(id: ID!): Portfolio
    portfolios(userId: ID): [Portfolio!]!
    alerts(userId: ID!): [Alert!]!
    user(id: ID!): User
  }

  type Mutation {
    createWallet(input: CreateWalletInput!): Wallet!
    createTransaction(input: CreateTransactionInput!): Transaction!
    createPortfolio(input: CreatePortfolioInput!): Portfolio!
    addHolding(input: AddHoldingInput!): PortfolioHolding!
    createAlert(input: CreateAlertInput!): Alert!
  }

  type Wallet {
    id: ID!
    address: String!
    cryptoType: String!
    balance: Float!
    userId: ID!
    transactions: [Transaction!]!
  }

  type Transaction {
    id: ID!
    walletId: ID!
    txHash: String!
    type: String!
    amount: Float!
    timestamp: String!
    status: String!
  }

  type Portfolio {
    id: ID!
    userId: ID!
    name: String!
    createdAt: String!
    holdings: [PortfolioHolding!]!
    totalValue: Float!
  }

  type PortfolioHolding {
    id: ID!
    portfolioId: ID!
    cryptoType: String!
    quantity: Float!
    averageBuyPrice: Float!
    currentValue: Float!
  }

  type Alert {
    id: ID!
    userId: ID!
    cryptoType: String!
    targetPrice: Float!
    condition: String!
    triggered: Boolean!
  }

  type User {
    id: ID!
    name: String!
    email: String!
    kycVerified: Boolean!
  }

  input CreateWalletInput {
    address: String!
    cryptoType: String!
    userId: ID!
  }

  input CreateTransactionInput {
    walletId: ID!
    txHash: String!
    type: String!
    amount: Float!
    status: String!
  }

  input CreatePortfolioInput {
    userId: ID!
    name: String!
  }

  input AddHoldingInput {
    portfolioId: ID!
    cryptoType: String!
    quantity: Float!
    averageBuyPrice: Float!
  }

  input CreateAlertInput {
    userId: ID!
    cryptoType: String!
    targetPrice: Float!
    condition: String!
  }
`;

// Resolvers
const resolvers = {
  Query: {
    wallet: (_, { address }) => {
      for (const [, wallet] of wallets) {
        if (wallet.address === address) return wallet;
      }
      return null;
    },
    wallets: (_, { userId }) => Array.from(wallets.values()).filter(w => w.userId === userId),
    portfolio: (_, { id }) => portfolios.get(id),
    portfolios: (_, { userId }) => Array.from(portfolios.values()).filter(p => p.userId === userId),
    alerts: (_, { userId }) => Array.from(alerts.values()).filter(a => a.userId === userId),
    user: (_, { id }) => users.get(id)
  },
  Wallet: {
    transactions: (wallet) => Array.from(transactions.values()).filter(t => t.walletId === wallet.id)
  },
  Portfolio: {
    holdings: (portfolio) => Array.from(holdings.values()).filter(h => h.portfolioId === portfolio.id),
    totalValue: (portfolio) => {
      let total = 0;
      for (const holding of Array.from(holdings.values()).filter(h => h.portfolioId === portfolio.id)) {
        total += holding.currentValue;
      }
      return total;
    }
  },
  PortfolioHolding: {
    currentValue: (holding) => holding.quantity * getCurrentPrice(holding.cryptoType)
  },
  Alert: {
    triggered: (alert) => {
      const price = getCurrentPrice(alert.cryptoType);
      return alert.condition === 'above' ? price >= alert.targetPrice : price <= alert.targetPrice;
    }
  },
  Mutation: {
    createWallet: (_, { input }) => {
      const wallet = { id: uuidv4(), ...input, balance: 0 };
      wallets.set(wallet.id, wallet);
      return wallet;
    },
    createTransaction: (_, { input }) => {
      const tx = { id: uuidv4(), ...input, timestamp: new Date().toISOString() };
      transactions.set(tx.id, tx);
      const wallet = wallets.get(tx.walletId);
      if (wallet) {
        wallet.balance += tx.type === 'receive' ? tx.amount : -tx.amount;
      }
      return tx;
    },
    createPortfolio: (_, { input }) => {
      const portfolio = { id: uuidv4(), ...input, createdAt: new Date().toISOString() };
      portfolios.set(portfolio.id, portfolio);
      return portfolio;
    },
    addHolding: (_, { input }) => {
      const holding = { id: uuidv4(), ...input };
      holdings.set(holding.id, holding);
      return holding;
    },
    createAlert: (_, { input }) => {
      const alert = { id: uuidv4(), ...input, triggered: false };
      alerts.set(alert.id, alert);
      return alert;
    }
  }
};

// Create server
const server = new ApolloServer({ typeDefs, resolvers });

server.listen().then(({ url }) => {
  console.log(`🚀 Server ready at ${url}`);
});
