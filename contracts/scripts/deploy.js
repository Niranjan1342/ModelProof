const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Starting deployment of ModelProofRegistry...");

  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contract with account:", deployer.address);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", hre.ethers.formatEther(balance), "ETH");

  const RegistryFactory = await hre.ethers.getContractFactory("ModelProofRegistry");
  const registry = await RegistryFactory.deploy();
  await registry.waitForDeployment();

  const contractAddress = await registry.getAddress();
  console.log(">>> ModelProofRegistry deployed successfully at:", contractAddress);

  // Read ABI from Hardhat artifact
  const artifactPath = path.join(
    __dirname,
    "../artifacts/contracts/ModelProofRegistry.sol/ModelProofRegistry.json"
  );
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

  const deploymentData = {
    address: contractAddress,
    deployer: deployer.address,
    network: hre.network.name,
    chainId: hre.network.config.chainId || 31337,
    deployedAt: new Date().toISOString(),
    abi: artifact.abi,
  };

  // 1. Save to contracts directory
  const contractsDeployPath = path.join(__dirname, "../deployment.json");
  fs.writeFileSync(contractsDeployPath, JSON.stringify(deploymentData, null, 2));
  console.log("Saved deployment info to:", contractsDeployPath);

  // 2. Save to backend/app/core/
  const backendDeployPath = path.join(__dirname, "../../backend/app/core/contract_deployment.json");
  fs.writeFileSync(backendDeployPath, JSON.stringify(deploymentData, null, 2));
  console.log("Saved deployment info to:", backendDeployPath);

  // 3. Save to frontend/src/contracts/
  const frontendDir = path.join(__dirname, "../../frontend/src/contracts");
  if (!fs.existsSync(frontendDir)) {
    fs.mkdirSync(frontendDir, { recursive: true });
  }
  const frontendDeployPath = path.join(frontendDir, "ModelProofRegistry.json");
  fs.writeFileSync(frontendDeployPath, JSON.stringify(deploymentData, null, 2));
  console.log("Saved deployment info to:", frontendDeployPath);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
