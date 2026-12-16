# Cipherlane

[Launch the live lab](https://vishalydv3406-rgb.github.io/cipherlane/) · BCSE309L Cryptography and Network Security

A browser lab for tracing a signed message from plaintext to ciphertext and back. Compare two key establishment approaches, test packet rejection, and explore classical ciphers. This is an original implementation inspired by the [Vigenère and Polybius project idea](https://github.com/Vatshayan/Final-Year-College-Project).

## Demo in three minutes

1. Open **Secure channel**. Send the sample as Alice. Compare Bob's inbox with the Base64 ciphertext, IV and SHA-256 digest. Send the same text again and compare packets.
2. Select **Simulate tampering** to change a ciphertext character. The signature check fails before decryption. **Replay packet** resubmits the original, which the receiver has already accepted.
3. Switch from ECDH to RSA-OAEP and repeat. Use **Copy packet** to inspect the JSON. RSA carries a wrapped key in the last header field.
4. Open **Classical lab**, encrypt with Caesar and expand all 26 shifts. Compare this with the keyword cipher and its Polybius encoding. Hill uses a fixed invertible matrix modulo 26 and retains trailing X padding. Spaces and case are discarded.
5. Run **Benchmarks**. Report the browser, CPU and payload sizes alongside your results. Browser scheduling and timer resolution affect these measurements. Timing alone cannot establish security.

## Communication options

- **Local simulation** runs both parties in one page.
- **Two tabs** on GitHub Pages uses BroadcastChannel. Select this mode in two tabs of the same browser profile and origin. Use only two tabs. The first peer is selected automatically. Compare fingerprints before sending. Re-select the mode on both sides to pair again.
- **Manual exchange** works across devices. Each person copies their public card and imports the other person's card. Compare both full fingerprints using a separate trusted channel. Send, copy the packet, then paste it into the recipient's inbox and choose Verify & decrypt. Keep both pages open.
- **WebSocket pair** replaces Two tabs when running locally. A loopback Node server forwards frames to the other client. Open the local address in two browser windows and select WebSocket pair in both. The relay has no history or acknowledgements. GitHub Pages hosts only the static client.

### Local setup

Use Node.js 22 or 24 and npm.

```sh
npm ci
npm test
npm start
```

Open http://127.0.0.1:8787 in both windows. The server binds only to loopback. Pages publishes the docs folder on main.

## Protocol and limits

Each page generates temporary P-256 ECDH and ECDSA key pairs and a 2048-bit RSA-OAEP key pair. A public card contains three Base64 SPKI keys. Its identifier is SHA-256 of the UTF-8 JSON array.

The signed header contains version, mode, sender and recipient IDs, a random 128-bit message salt, a random 96-bit IV and an optional wrapped key. ECDH uses HKDF-SHA-256 with the message salt and serialized header as context. RSA-OAEP with SHA-256 transports a fresh random 256-bit AES key. AES-GCM authenticates the header as additional data and produces a 128-bit tag. ECDSA-SHA-256 signs the serialized header and Base64 ciphertext including the tag. The receiver checks addressing, verifies the signature, decrypts and rejects previously accepted sender/salt combinations. The displayed digest is an inspection aid.

Use sample data only. This educational protocol has no independent audit, account authentication, forward secrecy within a session, persistent replay protection, or protection from a compromised page. Anyone able to substitute both cards could impersonate peers unless you independently compare fingerprints. Metadata and message length remain visible. Refreshing discards keys and replay history. Classical algorithms never protect channel traffic.

## References

- [Web Crypto key derivation](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey)
- [AES-GCM parameters](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams)
- [Web Crypto signatures](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign)
