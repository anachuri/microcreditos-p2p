import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';

const kp = Keypair.generate();
console.log('AGENT_PUBLIC_KEY =', kp.publicKey.toBase58());
console.log('AGENT_PRIVATE_KEY =', bs58.encode(kp.secretKey));
