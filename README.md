# Cipherlane

**[Open live chat](https://vishalydv3406-rgb.github.io/cipherlane/chat.html)** · **[Explore 45 BCSE309L experiments](https://vishalydv3406-rgb.github.io/cipherlane/labs.html)**

## Chat from two devices

Open Live chat on the first device. Copy the invite privately to a second device and open it there. Keep both pages open. Compare the verification codes over a separate trusted channel before sending. A delivered label means the receiving client acknowledged the message. It does not show that a person read it. Start a new room if either page reloads.

The live app uses a dedicated [Railway WebSocket relay](https://cipherlane-relay-production.up.railway.app/) deployed from railway.ts as a Bun function. The function is deployed separately from Pages. Trial credits limit its lifetime. If unavailable, create a [shared relay room](https://vishalydv3406-rgb.github.io/cipherlane/chat.html?shared) and share its new invite. This optional fallback uses MQTT over secure WebSockets through the [EMQX public test broker](https://www.emqx.com/en/mqtt/public-mqtt5-broker). The invite contains a random 256-bit room key in the URL fragment. The topic uses a hash of the secret. AES-GCM wraps the public cards, signed challenges, messages and receipts before publication. Messages also use the signed CL1 envelope below. The first remote identity is pinned for this page session. Anyone holding the invite can attempt to join. The broker can observe metadata, delay or drop traffic. There is no guaranteed availability, offline queue or cross-session history. Use fictional data.

## BCSE309L workbench

| Module | Labs | Examples |
|---|---:|---|
| [1 · Number theory](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-1) | 8 | Euclid, inverse, primality, Fermat, Euler, CRT, discrete logs, GF(2⁸) |
| [2 · Symmetric](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-9) | 6 | Random bytes, AES modes, DES, IDEA arithmetic, RC4 |
| [3 · Public keys](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-15) | 7 | RSA, DH substitution, curve arithmetic, ElGamal, homomorphism, Shamir |
| [4 · Hashes](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-22) | 5 | Digest comparison, avalanche, birthday probability, truncated collision, HMAC |
| [5 · Authentication](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-27) | 6 | ECDSA, RSA-PSS, ElGamal, challenge, Kerberos and certificate models |
| [6 · Networks](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-33) | 4 | TLS handshake and transcript, ESP encapsulation and replay window |
| [7 · System security](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-37) | 7 | Email envelopes, SET digest, PBKDF2, cookies, firewall, detection, access control |
| [8 · Contemporary](https://vishalydv3406-rgb.github.io/cipherlane/labs.html#lab-44) | 2 | ML-KEM-768 and Merkle commitments |

Models illustrate decisions and packet layouts. They do not implement complete infrastructure such as a certificate authority, Kerberos server or IPsec endpoint. Legacy CryptoJS examples run only in the workbench. The chat never uses these teaching ciphers.

### Dedicated WebSocket deployment

The included Node server serves both the browser app and room sockets. Use a single instance behind HTTPS with an injected PORT, preserved Host and WebSocket upgrades. A Render blueprint is included in render.yaml. On that deployment open /chat.html on the service host. It connects directly to the same host. Rooms are in memory, with two sockets per room and no persistent storage. Public hosting needs additional abuse controls before production use.

Edit src/chat.js or src/labs.js and the imported modules, then run `npm run build` to regenerate the browser bundles and licenses before committing. The static files in docs are ready to serve.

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

- [NIST FIPS 203 · ML-KEM](https://csrc.nist.gov/pubs/fips/203/final)
- [TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446.html) and [IPsec ESP](https://www.rfc-editor.org/rfc/rfc4303)
- [OpenPGP](https://www.rfc-editor.org/rfc/rfc9580) and [S/MIME](https://www.rfc-editor.org/rfc/rfc8551)

- [Web Crypto key derivation](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey)
- [AES-GCM parameters](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams)
- [Web Crypto signatures](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign)

