# Private On-chain Event Ticketing

Unlock a new era of event ticketing with our **Private On-chain Event Ticketing** solution, powered by **Zama's Fully Homomorphic Encryption (FHE) technology**. This innovative platform enables secure and anonymous ticket purchasing while ensuring the integrity and validity of your event tickets through advanced cryptographic protocols.

## The Problem We Solve

The traditional event ticketing system is rife with challenges, including identity exposure and fraudulent ticket sales. Buyers are often required to share personal information, risking their privacy and security. Moreover, the lack of a robust verification process can lead to invalid tickets being presented at venues, causing inconvenience for organizers and attendees alike.

## The FHE Solution

Our solution leverages the power of **Fully Homomorphic Encryption** to protect user identities while ensuring seamless verification of ticket validity. By using this advanced cryptographic technique, ticket buyers generate encrypted NFT tickets that can be validated without revealing their personal information during entry. This unique approach not only maintains privacy but enhances trust among users and event organizers.

This implementation utilizes Zama's open-source libraries, including **Concrete** and **TFHE-rs**, allowing us to create an offline verification protocol that ensures tickets are both secure and verifiable.

## Core Features

- **Encrypted NFT Ticket Generation:** Create unique, secure tickets that protect purchasers' identities.
- **FHE Offline Verification Protocol:** Verify ticket validity without exposing user data, ensuring a smooth entry experience.
- **Privacy-Focused Entry Counting:** Maintain attendee anonymity while accurately counting entries.
- **Secondary Market Privacy Protection:** Facilitate ticket resale without compromising the original buyer's personal information.

## Technology Stack

Our Private On-chain Event Ticketing solution is built on the following technologies:

- **Zama FHE SDK**: The foundation for confidential computing in our application.
- **Solidity**: Smart contract language for Ethereum.
- **Node.js**: Backend environment for handling server-side logic.
- **Hardhat**: Development environment for compiling and testing smart contracts.
- **Web3.js**: Interact with the Ethereum blockchain from the frontend.

## Directory Structure

Here’s a quick view of the directory structure of the project:
fhe-anon-ticket/
│
├── contracts/
│   └── fhe-anon-ticket.sol
│
├── scripts/
│   └── deploy.js
│
├── test/
│   └── ticket.test.js
│
├── package.json
├── hardhat.config.js
└── README.md

## Installation Guide

To set up the project, follow these steps:

1. Ensure you have **Node.js** installed on your machine.
2. Download the project files.
3. Navigate to the project directory in your terminal.
4. Run the following command to install the necessary dependencies, including Zama FHE libraries:bash
   npm install

**IMPORTANT:** Please refrain from using `git clone` or any direct URLs to download this project.

## Build & Run Guide

Once you have installed the dependencies, you can compile, test, and run the project:

### Compiling the Smart Contracts

To compile the Solidity smart contracts, use the following command:bash
npx hardhat compile

### Running Tests

To ensure that everything is working as expected, run the tests with:bash
npx hardhat test

### Deploying to a Local Network

To deploy the smart contracts on a local Ethereum network:

1. Start a local blockchain using Hardhat:bash
   npx hardhat node

2. In another terminal, deploy the contracts:bash
   npx hardhat run scripts/deploy.js --network localhost

### Running the DApp

Set up a simple server to run the application. Install a local server like `http-server` and run:bash
npx http-server .

Now you can access the DApp locally and start purchasing tickets!

## Thank You

### Powered by Zama

We would like to express our gratitude to the Zama team for their pioneering work in the field of Fully Homomorphic Encryption and their open-source tools. Their contributions make it possible to create secure and confidential blockchain applications like our Private On-chain Event Ticketing solution.