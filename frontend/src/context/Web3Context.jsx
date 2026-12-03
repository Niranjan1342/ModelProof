import React, { createContext, useContext, useState, useEffect } from 'react';
import { ethers } from 'ethers';
import contractDeployment from '../contracts/ModelProofRegistry.json';

const Web3Context = createContext(null);

export const Web3Provider = ({ children }) => {
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [networkName, setNetworkName] = useState('Local Hardhat (31337)');
  const [nodeConnected, setNodeConnected] = useState(false);

  const contractAddress = contractDeployment.address;
  const contractABI = contractDeployment.abi;

  // Initialize Read-Only Provider to Local Hardhat Node
  useEffect(() => {
    const initReadOnly = async () => {
      try {
        const localProvider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
        const network = await localProvider.getNetwork();
        setProvider(localProvider);
        setChainId(Number(network.chainId));
        setNodeConnected(true);

        if (contractAddress && contractABI) {
          const readContract = new ethers.Contract(contractAddress, contractABI, localProvider);
          setContract(readContract);
        }
      } catch (err) {
        console.warn("Could not connect to local RPC provider:", err.message);
        setNodeConnected(false);
      }
    };
    initReadOnly();
  }, [contractAddress]);

  // Connect MetaMask Wallet
  const connectWallet = async () => {
    if (typeof window.ethereum === 'undefined') {
      alert("MetaMask is not detected. Please install the MetaMask browser extension to sign transactions directly.");
      return null;
    }

    try {
      setIsConnecting(true);
      const browserProvider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await browserProvider.send("eth_requestAccounts", []);
      const currentSigner = await browserProvider.getSigner();
      const network = await browserProvider.getNetwork();

      setProvider(browserProvider);
      setSigner(currentSigner);
      setAccount(accounts[0]);
      setChainId(Number(network.chainId));
      setNetworkName(network.name === 'unknown' ? `Chain ${network.chainId}` : network.name);
      setNodeConnected(true);

      if (contractAddress && contractABI) {
        const writableContract = new ethers.Contract(contractAddress, contractABI, currentSigner);
        setContract(writableContract);
      }

      setIsConnecting(false);
      return accounts[0];
    } catch (err) {
      console.error("Wallet connection error:", err);
      setIsConnecting(false);
      return null;
    }
  };

  // Direct On-Chain Model Hash Verification via Contract View
  const verifyModelOnChain = async (modelId, version, hashHex) => {
    if (!contract) return { error: "Contract not loaded" };
    try {
      let clean = hashHex.toLowerCase().replace("0x", "");
      const bytes32Hash = "0x" + clean;
      const res = await contract.verifyModelHash(modelId, version, bytes32Hash);
      const [status, expectedHash, registeredAt, isRevoked] = res;

      const statusMap = { 0: "NOT_FOUND", 1: "VERIFIED", 2: "TAMPERED", 3: "REVOKED" };
      return {
        status: statusMap[Number(status)] || "UNKNOWN",
        expectedHash: expectedHash,
        registeredAt: Number(registeredAt),
        isRevoked: isRevoked
      };
    } catch (err) {
      console.error("Direct contract call failed:", err);
      return { error: err.message };
    }
  };

  // Direct On-Chain Prediction Audit Verification via Contract View
  const verifyPredictionOnChain = async (predictionIdStr, auditHashHex) => {
    if (!contract) return { error: "Contract not loaded" };
    try {
      const predBytes32 = ethers.keccak256(ethers.toUtf8Bytes(predictionIdStr));
      let clean = auditHashHex.toLowerCase().replace("0x", "");
      const bytes32Audit = "0x" + clean;

      const res = await contract.verifyPredictionAudit(predBytes32, bytes32Audit);
      const [isVerified, expectedHash, timestamp, modelId, modelVersion, auditor] = res;

      return {
        isVerified,
        expectedHash,
        timestamp: Number(timestamp),
        modelId,
        modelVersion,
        auditor
      };
    } catch (err) {
      console.error("Direct contract call failed:", err);
      return { error: err.message };
    }
  };

  return (
    <Web3Context.Provider
      value={{
        account,
        chainId,
        provider,
        signer,
        contract,
        contractAddress,
        isConnecting,
        networkName,
        nodeConnected,
        connectWallet,
        verifyModelOnChain,
        verifyPredictionOnChain,
      }}
    >
      {children}
    </Web3Context.Provider>
  );
};

export const useWeb3 = () => useContext(Web3Context);
