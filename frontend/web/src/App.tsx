import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface TicketData {
  id: string;
  name: string;
  eventDate: number;
  venue: string;
  encryptedPrice: string;
  creator: string;
  isVerified: boolean;
  decryptedValue: number;
  publicValue1: number;
  publicValue2: number;
  description: string;
  timestamp: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<TicketData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending", 
    message: "" 
  });
  const [newTicketData, setNewTicketData] = useState({ 
    name: "", 
    venue: "", 
    price: "", 
    capacity: "", 
    description: "" 
  });
  const [selectedTicket, setSelectedTicket] = useState<TicketData | null>(null);
  const [decryptedPrice, setDecryptedPrice] = useState<number | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [userHistory, setUserHistory] = useState<string[]>([]);
  const [stats, setStats] = useState({ total: 0, verified: 0, averagePrice: 0 });
  const [searchTerm, setSearchTerm] = useState("");
  const [showCharts, setShowCharts] = useState(false);

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevm = async () => {
      if (!isConnected) return;
      if (isInitialized || fhevmInitializing) return;
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('FHEVM init error:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };
    initFhevm();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadData = async () => {
      try {
        await loadTickets();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Load error:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [isConnected]);

  const loadTickets = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setTickets([]);
        return;
      }
      const businessIds = await contract.getAllBusinessIds();
      const ticketsList: TicketData[] = [];
      for (const id of businessIds) {
        try {
          const data = await contract.getBusinessData(id);
          ticketsList.push({
            id,
            name: data.name,
            eventDate: Number(data.publicValue1),
            venue: data.description,
            encryptedPrice: id,
            creator: data.creator,
            isVerified: data.isVerified,
            decryptedValue: Number(data.decryptedValue) || 0,
            publicValue1: Number(data.publicValue1) || 0,
            publicValue2: Number(data.publicValue2) || 0,
            description: data.description,
            timestamp: Number(data.timestamp)
          });
        } catch (e) {
          console.error('Error loading ticket:', e);
        }
      }
      setTickets(ticketsList);
      updateStats(ticketsList);
    } catch (e) {
      console.error('Failed to load tickets:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setTickets([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const updateStats = (ticketsList: TicketData[]) => {
    const total = ticketsList.length;
    const verified = ticketsList.filter(t => t.isVerified).length;
    const avg = ticketsList.length > 0 
      ? ticketsList.reduce((sum, t) => sum + (t.decryptedValue || 0), 0) / ticketsList.length 
      : 0;
    setStats({ total, verified, averagePrice: avg });
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create tickets" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initializing" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    setShowCreateModal(true);
  };

  const createTicket = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    setCreatingTicket(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating ticket with FHE..." });
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("No contract");
      const priceValue = parseInt(newTicketData.price) || 0;
      const businessId = `ticket-${Date.now()}`;
      const encryptedResult = await encrypt(contractAddress, address, priceValue);
      const tx = await contract.createBusinessData(
        businessId,
        newTicketData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        Date.now() + 30 * 24 * 60 * 60 * 1000,
        parseInt(newTicketData.capacity) || 0,
        newTicketData.venue
      );
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for confirmation..." });
      await tx.wait();
      setTransactionStatus({ visible: true, status: "success", message: "Ticket created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      addHistory(`Created ticket: ${newTicketData.name}`);
      await loadTickets();
      setShowCreateModal(false);
      setNewTicketData({ name: "", venue: "", price: "", capacity: "", description: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected") 
        ? "Transaction rejected" 
        : "Creation failed";
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingTicket(false); 
    }
  };

  const handleDecryptClick = async (ticketId: string) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    return await decryptData(ticketId);
  };

  const decryptData = async (ticketId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      const ticketData = await contractRead.getBusinessData(ticketId);
      if (ticketData.isVerified) {
        const storedValue = Number(ticketData.decryptedValue) || 0;
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        addHistory(`Verified ticket: ${ticketId}`);
        return storedValue;
      }
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      const encryptedValueHandle = await contractRead.getEncryptedValue(ticketId);
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(ticketId, abiEncodedClearValues, decryptionProof)
      );
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying..." });
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      await loadTickets();
      setTransactionStatus({ visible: true, status: "success", message: "Decrypted successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      addHistory(`Decrypted ticket: ${ticketId}`);
      return Number(clearValue);
    } catch (e: any) { 
      if (e.message?.includes("already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        await loadTickets();
        return null;
      }
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const addHistory = (action: string) => {
    setUserHistory(prev => [`${new Date().toLocaleTimeString()}: ${action}`, ...prev.slice(0, 9)]);
  };

  const handleAvailabilityCheck = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      const available = await contract.isAvailable();
      if (available) {
        setTransactionStatus({ visible: true, status: "success", message: "Availability check passed" });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
        addHistory("Checked contract availability");
      }
    } catch (e) {
      console.error('Availability check error:', e);
    }
  };

  const filteredTickets = tickets.filter(ticket => 
    ticket.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ticket.venue.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ticket.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Loading encrypted ticketing...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>FHE Anon Ticket</h1>
          <p>Private On-chain Event Ticketing</p>
        </div>
        <div className="header-actions">
          <button onClick={() => setShowIntro(!showIntro)} className="intro-btn">
            {showIntro ? "Hide Intro" : "Show Intro"}
          </button>
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
          >
            + New Ticket
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>

      {showIntro && (
        <div className="intro-panel">
          <h2>Private Ticketing with FHE</h2>
          <p>Fully Homomorphic Encryption enables private ticket verification without exposing personal data.</p>
          <div className="feature-list">
            <div className="feature">
              <div className="feature-icon">🔐</div>
              <h4>Encrypted NFT Tickets</h4>
              <p>Ticket data encrypted using FHE for complete privacy.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">🔄</div>
              <h4>FHE Offline Verification</h4>
              <p>Verify tickets without revealing personal information.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">👤</div>
              <h4>Private Entry Counting</h4>
              <p>Track entry counts while maintaining attendee privacy.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">🛡️</div>
              <h4>Secondary Trade Protection</h4>
              <p>Secure resale with privacy preservation.</p>
            </div>
          </div>
        </div>
      )}

      <div className="dashboard-section">
        <div className="stats-grid">
          <div className="stat-card">
            <h3>Total Tickets</h3>
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">On-chain</div>
          </div>
          <div className="stat-card">
            <h3>Verified Tickets</h3>
            <div className="stat-value">{stats.verified}</div>
            <div className="stat-label">FHE Decrypted</div>
          </div>
          <div className="stat-card">
            <h3>Avg Price</h3>
            <div className="stat-value">{stats.averagePrice.toFixed(2)}</div>
            <div className="stat-label">Encrypted Average</div>
          </div>
          <div className="stat-card">
            <h3>Contract Status</h3>
            <div className="stat-value">
              <button onClick={handleAvailabilityCheck} className="status-btn">
                Check
              </button>
            </div>
            <div className="stat-label">isAvailable</div>
          </div>
        </div>
      </div>

      <div className="main-content">
        <div className="content-left">
          <div className="section-header">
            <h2>Event Tickets</h2>
            <div className="header-controls">
              <input 
                type="text" 
                placeholder="Search tickets..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
              <button onClick={loadTickets} className="refresh-btn" disabled={isRefreshing}>
                {isRefreshing ? "..." : "Refresh"}
              </button>
            </div>
          </div>
          
          <div className="tickets-list">
            {filteredTickets.length === 0 ? (
              <div className="no-tickets">
                <p>No tickets found</p>
                <button 
                  className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                  onClick={handleCreateClick}
                >
                  {!isConnected ? "Connect to Create" : "Create First Ticket"}
                </button>
              </div>
            ) : filteredTickets.map((ticket) => (
              <div 
                className={`ticket-card ${ticket.isVerified ? "verified" : ""}`} 
                key={ticket.id}
                onClick={() => setSelectedTicket(ticket)}
              >
                <div className="ticket-header">
                  <h3>{ticket.name}</h3>
                  <span className="ticket-status">
                    {ticket.isVerified ? "✅ Verified" : "🔐 Encrypted"}
                  </span>
                </div>
                <div className="ticket-details">
                  <div className="detail">
                    <span>Venue:</span>
                    <strong>{ticket.venue}</strong>
                  </div>
                  <div className="detail">
                    <span>Date:</span>
                    <strong>{new Date(ticket.eventDate).toLocaleDateString()}</strong>
                  </div>
                  <div className="detail">
                    <span>Creator:</span>
                    <strong>{ticket.creator.substring(0, 6)}...{ticket.creator.substring(38)}</strong>
                  </div>
                  <div className="detail">
                    <span>Price:</span>
                    <strong>
                      {ticket.isVerified ? 
                        `${ticket.decryptedValue} (Decrypted)` : 
                        "🔒 Encrypted"
                      }
                    </strong>
                  </div>
                </div>
                <button 
                  className={`decrypt-btn ${ticket.isVerified ? 'verified' : ''}`}
                  onClick={async (e) => {
                    e.stopPropagation();
                    const result = await handleDecryptClick(ticket.id);
                    if (result !== null) {
                      setDecryptedPrice(result);
                    }
                  }}
                  disabled={isDecrypting || fheIsDecrypting || ticket.isVerified}
                >
                  {ticket.isVerified ? "Verified" : "Decrypt with FHE"}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="content-right">
          <div className="right-panel">
            <h3>User History</h3>
            <div className="history-list">
              {userHistory.length === 0 ? (
                <p className="no-history">No recent activity</p>
              ) : (
                userHistory.map((item, index) => (
                  <div key={index} className="history-item">
                    <div className="history-time">{item.split(':')[0]}</div>
                    <div className="history-action">{item.split(':').slice(1).join(':')}</div>
                  </div>
                ))
              )}
            </div>
          </div>
          
          <div className="right-panel">
            <h3>FHE Process</h3>
            <div className="process-flow">
              <div className="process-step">
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <h4>Encrypt Integer</h4>
                    <p>Ticket price encrypted using FHE</p>
                  </div>
              </div>
              <div className="process-arrow">→</div>
              <div className="process-step">
                <div className="step-number">2</div>
                <div className="step-content">
                  <h4>Store On-chain</h4>
                  <p>Encrypted data stored publicly</p>
                </div>
              </div>
              <div className="process-arrow">→</div>
              <div className="process-step">
                <div className="step-number">3</div>
                <div className="step-content">
                  <h4>Offline Decrypt</h4>
                  <p>Client-side FHE decryption</p>
                </div>
              </div>
              <div className="process-arrow">→</div>
              <div className="process-step">
                <div className="step-number">4</div>
                <div className="step-content">
                  <h4>Verify On-chain</h4>
                  <p>Proof submission for validation</p>
                </div>
              </div>
            </div>
          </div>

          <div className="right-panel">
            <h3>FAQ</h3>
            <div className="faq-list">
              <div className="faq-item">
                <h4>What is FHE?</h4>
                <p>Fully Homomorphic Encryption allows computations on encrypted data without decryption.</p>
              </div>
              <div className="faq-item">
                <h4>How are tickets private?</h4>
                <p>Ticket data is encrypted using FHE, only verified without exposing personal information.</p>
              </div>
              <div className="faq-item">
                <h4>Can I resell tickets?</h4>
                <p>Yes, with privacy protection through encrypted secondary transactions.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showCreateModal && (
        <ModalCreateTicket 
          onSubmit={createTicket} 
          onClose={() => setShowCreateModal(false)} 
          creating={creatingTicket} 
          ticketData={newTicketData} 
          setTicketData={setNewTicketData}
          isEncrypting={isEncrypting}
        />
      )}

      {selectedTicket && (
        <TicketDetailModal 
          ticket={selectedTicket} 
          onClose={() => { 
            setSelectedTicket(null); 
            setDecryptedPrice(null); 
          }} 
          decryptedPrice={decryptedPrice} 
          isDecrypting={isDecrypting || fheIsDecrypting} 
          decryptData={() => handleDecryptClick(selectedTicket.id)}
          isConnected={isConnected}
          isFhevmInitialized={isInitialized && !fhevmInitializing}
        />
      )}

      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}

      {showCharts && (
        <div className="charts-modal">
          <div className="charts-content">
            <div className="chart-container">
              <h3>Ticket Statistics</h3>
              <div className="chart-placeholder">
                <p>Chart visualization would appear here</p>
                <p>Showing encrypted data analytics</p>
              </div>
            </div>
            <button onClick={() => setShowCharts(false)} className="close-charts">Close</button>
          </div>
        </div>
      )}
    </div>
  );
};

const ModalCreateTicket: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  ticketData: any;
  setTicketData: (data: any) => void;
  isEncrypting: boolean;
}> = ({ onSubmit, onClose, creating, ticketData, setTicketData, isEncrypting }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'price' || name === 'capacity') {
      const intValue = value.replace(/[^\d]/g, '');
      setTicketData({ ...ticketData, [name]: intValue });
    } else {
      setTicketData({ ...ticketData, [name]: value });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal">
        <div className="modal-header">
          <h2>Create Encrypted Ticket</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE Encryption</strong>
            <p>Ticket price encrypted as integer using FHE</p>
          </div>
          <div className="form-group">
            <label>Event Name *</label>
            <input 
              type="text" 
              name="name" 
              value={ticketData.name} 
              onChange={handleChange} 
              placeholder="Enter event name..." 
            />
          </div>
          <div className="form-group">
            <label>Venue *</label>
            <input 
              type="text" 
              name="venue" 
              value={ticketData.venue} 
              onChange={handleChange} 
              placeholder="Enter venue..." 
            />
          </div>
          <div className="form-group">
            <label>Ticket Price (Integer) *</label>
            <input 
              type="number" 
              name="price" 
              value={ticketData.price} 
              onChange={handleChange} 
              placeholder="Enter price..." 
              min="0"
              step="1"
            />
            <div className="data-label">FHE Encrypted Integer</div>
          </div>
          <div className="form-group">
            <label>Capacity *</label>
            <input 
              type="number" 
              name="capacity" 
              value={ticketData.capacity} 
              onChange={handleChange} 
              placeholder="Enter capacity..." 
              min="1"
              step="1"
            />
            <div className="data-label">Public Data</div>
          </div>
        </div>
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || isEncrypting || !ticketData.name || !ticketData.venue || !ticketData.price || !ticketData.capacity} 
            className="submit-btn"
          >
            {creating || isEncrypting ? "Encrypting..." : "Create Ticket"}
          </button>
        </div>
      </div>
    </div>
  );
};

const TicketDetailModal: React.FC<{
  ticket: TicketData;
  onClose: () => void;
  decryptedPrice: number | null;
  isDecrypting: boolean;
  decryptData: () => Promise<number | null>;
  isConnected: boolean;
  isFhevmInitialized: boolean;
}> = ({ ticket, onClose, decryptedPrice, isDecrypting, decryptData, isConnected, isFhevmInitialized }) => {
  const handleDecrypt = async () => {
    if (!isConnected) return;
    if (!isFhevmInitialized) return;
    await decryptData();
  };

  return (
    <div className="modal-overlay">
      <div className="detail-modal">
        <div className="modal-header">
          <h2>Ticket Details</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        <div className="modal-body">
          <div className="ticket-info">
            <div className="info-row">
              <span>Event:</span>
              <strong>{ticket.name}</strong>
            </div>
            <div className="info-row">
              <span>Venue:</span>
              <strong>{ticket.venue}</strong>
            </div>
            <div className="info-row">
              <span>Date:</span>
              <strong>{new Date(ticket.eventDate).toLocaleDateString()}</strong>
            </div>
            <div className="info-row">
              <span>Creator:</span>
              <strong>{ticket.creator.substring(0, 6)}...{ticket.creator.substring(38)}</strong>
            </div>
            <div className="info-row">
              <span>Capacity:</span>
              <strong>{ticket.publicValue2}</strong>
            </div>
            <div className="info-row">
              <span>Created:</span>
              <strong>{new Date(ticket.timestamp * 1000).toLocaleString()}</strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Encrypted Data</h3>
            <div className="data-row">
              <div className="data-label">Ticket Price:</div>
              <div className="data-value">
                {ticket.isVerified ? 
                  `${ticket.decryptedValue} (Verified)` : 
                  decryptedPrice !== null ? 
                  `${decryptedPrice} (Decrypted)` : 
                  "🔒 FHE Encrypted"
                }
              </div>
              {!isConnected ? (
                <button className="decrypt-btn disabled">
                  Connect to Decrypt
                </button>
              ) : !isFhevmInitialized ? (
                <button className="decrypt-btn disabled">
                  Initializing...
                </button>
              ) : (
                <button 
                  className={`decrypt-btn ${(ticket.isVerified || decryptedPrice !== null) ? 'decrypted' : ''}`}
                  onClick={handleDecrypt} 
                  disabled={isDecrypting}
                >
                  {isDecrypting ? "Decrypting..." : 
                   ticket.isVerified ? "Verified" : 
                   decryptedPrice !== null ? "Re-verify" : 
                   "Decrypt with FHE"}
                </button>
              )}
            </div>
            
            <div className="fhe-info">
              <div className="fhe-icon">🔐</div>
              <div>
                <strong>FHE Verification Process</strong>
                <p>Data encrypted on-chain. Click decrypt to perform offline FHE decryption and on-chain verification.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button onClick={onClose} className="close-btn">Close</button>
        </div>
      </div>
    </div>
  );
};

export default App;