const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  if (!deployer) {
    throw new Error("No deployer account configured. Set PRIVATE_KEY in backend/.env");
  }

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Deploying FundDistribution to network:", hre.network.name);
  console.log("Deployer address:", deployer.address);
  console.log("Deployer balance:", hre.ethers.formatEther(balance), "AVAX");

  const FundDistribution = await hre.ethers.getContractFactory("FundDistribution");
  const contract = await FundDistribution.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  console.log("FundDistribution deployed to:", contractAddress);
  console.log(`Explorer: https://testnet.snowtrace.io/address/${contractAddress}`);

  const artifact = await hre.artifacts.readArtifact("FundDistribution");
  const abiPath = path.resolve(__dirname, "..", "backend", "FundDistribution.json");
  fs.writeFileSync(abiPath, JSON.stringify(artifact.abi, null, 2));
  console.log("Updated ABI at:", abiPath);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
