pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract PrivateTicketingSystem is ZamaEthereumConfig {
    
    struct Ticket {
        string eventId;                 
        euint32 encryptedTicketId;      
        uint256 price;                  
        uint256 purchaseTime;           
        address buyer;                 
        uint32 decryptedTicketId;      
        bool isValid;                  
    }
    
    mapping(string => Ticket) public tickets;
    mapping(string => uint256) public eventTicketCounts;
    
    string[] public ticketIds;
    
    event TicketCreated(string indexed ticketId, address indexed buyer);
    event TicketValidated(string indexed ticketId, uint32 decryptedTicketId);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function createTicket(
        string calldata ticketId,
        string calldata eventId,
        externalEuint32 encryptedTicketId,
        bytes calldata inputProof,
        uint256 price
    ) external {
        require(bytes(tickets[ticketId].eventId).length == 0, "Ticket already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedTicketId, inputProof)), "Invalid encrypted input");
        
        tickets[ticketId] = Ticket({
            eventId: eventId,
            encryptedTicketId: FHE.fromExternal(encryptedTicketId, inputProof),
            price: price,
            purchaseTime: block.timestamp,
            buyer: msg.sender,
            decryptedTicketId: 0,
            isValid: false
        });
        
        FHE.allowThis(tickets[ticketId].encryptedTicketId);
        FHE.makePubliclyDecryptable(tickets[ticketId].encryptedTicketId);
        
        ticketIds.push(ticketId);
        eventTicketCounts[eventId]++;
        
        emit TicketCreated(ticketId, msg.sender);
    }
    
    function validateTicket(
        string calldata ticketId, 
        bytes memory abiEncodedClearValue,
        bytes memory decryptionProof
    ) external {
        require(bytes(tickets[ticketId].eventId).length > 0, "Ticket does not exist");
        require(!tickets[ticketId].isValid, "Ticket already validated");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(tickets[ticketId].encryptedTicketId);
        
        FHE.checkSignatures(cts, abiEncodedClearValue, decryptionProof);
        
        uint32 decodedValue = abi.decode(abiEncodedClearValue, (uint32));
        
        tickets[ticketId].decryptedTicketId = decodedValue;
        tickets[ticketId].isValid = true;
        
        emit TicketValidated(ticketId, decodedValue);
    }
    
    function getEncryptedTicketId(string calldata ticketId) external view returns (euint32) {
        require(bytes(tickets[ticketId].eventId).length > 0, "Ticket does not exist");
        return tickets[ticketId].encryptedTicketId;
    }
    
    function getTicketDetails(string calldata ticketId) external view returns (
        string memory eventId,
        uint256 price,
        uint256 purchaseTime,
        address buyer,
        bool isValid,
        uint32 decryptedTicketId
    ) {
        require(bytes(tickets[ticketId].eventId).length > 0, "Ticket does not exist");
        Ticket storage ticket = tickets[ticketId];
        
        return (
            ticket.eventId,
            ticket.price,
            ticket.purchaseTime,
            ticket.buyer,
            ticket.isValid,
            ticket.decryptedTicketId
        );
    }
    
    function getAllTicketIds() external view returns (string[] memory) {
        return ticketIds;
    }
    
    function getEventTicketCount(string calldata eventId) external view returns (uint256) {
        return eventTicketCounts[eventId];
    }
    
    function transferTicket(string calldata ticketId, address newOwner) external {
        require(bytes(tickets[ticketId].eventId).length > 0, "Ticket does not exist");
        require(msg.sender == tickets[ticketId].buyer, "Only ticket owner can transfer");
        
        tickets[ticketId].buyer = newOwner;
    }
}