// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract FundDistribution is Ownable {
    event FundsDistributed(
        address indexed project,
        address[] recipients,
        uint256[] amounts,
        string projectType
    );

    constructor() Ownable(msg.sender) {}

    function distributeFunds(
        address[] calldata recipients,
        uint256[] calldata amounts,
        string calldata projectType
    ) external payable {
        require(recipients.length > 0, "At least one recipient required");
        require(recipients.length == amounts.length, "Recipients and amounts length mismatch");

        uint256 totalAmount = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            require(recipients[i] != address(0), "Invalid recipient address");
            require(amounts[i] > 0, "Amount must be greater than zero");
            totalAmount += amounts[i];
        }

        require(msg.value == totalAmount, "Sent AVAX must match total distribution amount");

        for (uint256 i = 0; i < recipients.length; i++) {
            (bool success, ) = payable(recipients[i]).call{value: amounts[i]}("");
            require(success, "AVAX transfer failed");
        }

        emit FundsDistributed(msg.sender, recipients, amounts, projectType);
    }

    function withdrawETH(uint256 amount) external onlyOwner {
        require(address(this).balance >= amount, "Insufficient contract balance");
        (bool success, ) = payable(owner()).call{value: amount}("");
        require(success, "Withdrawal failed");
    }
}
