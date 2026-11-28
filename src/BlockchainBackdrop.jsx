import React from 'react';

const cubeFaces = ['front', 'back', 'left', 'right', 'top', 'bottom'];

function BlockchainCube({ className }) {
  return (
    <div className={`blockchain-cube ${className}`}>
      {cubeFaces.map((face) => <span className={`blockchain-cube-face face-${face}`} key={face} />)}
    </div>
  );
}

function BlockchainBackdrop() {
  return (
    <div className="blockchain-backdrop" aria-hidden="true">
      <svg className="blockchain-links" viewBox="0 0 1000 600" preserveAspectRatio="none">
        <g className="network-wire">
          <path d="M174 154 340 250 500 154 814 154 694 442 414 454 340 250" />
          <path d="M174 154 250 408 414 454" />
        </g>
        <g className="network-pulse">
          <path d="M174 154 340 250 500 154 814 154 694 442 414 454 340 250" />
          <path d="M174 154 250 408 414 454" />
        </g>
        <g className="network-nodes">
          <circle cx="174" cy="154" r="4" />
          <circle cx="340" cy="250" r="4" />
          <circle cx="500" cy="154" r="4" />
          <circle cx="814" cy="154" r="4" />
          <circle cx="694" cy="442" r="4" />
          <circle cx="414" cy="454" r="4" />
          <circle cx="250" cy="408" r="4" />
        </g>
      </svg>
      <BlockchainCube className="blockchain-cube-one" />
      <BlockchainCube className="blockchain-cube-two" />
      <BlockchainCube className="blockchain-cube-three" />
      <BlockchainCube className="blockchain-cube-four" />
    </div>
  );
}

export default BlockchainBackdrop;
