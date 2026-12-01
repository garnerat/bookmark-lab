// RSA Exposure Triage for Keystone Family Law.
// The firm, the portal, the keys, and the effort guesses were invented
// for this page. Nothing here calls a network.
// Source post: https://x.com/franzbruckhoff/status/2126472666718613584
// The 2048-bit RSA break discussed there is an unverified rumor.
(function () {
  "use strict";

  var ORG = "Keystone Family Law";
  var SOURCE = "https://x.com/franzbruckhoff/status/2126472666718613584";

  var SCENARIOS = [
    {
      id: "rsa",
      name: "Rumor: classical 2048-bit RSA break",
      short: "RSA rumor",
      blurb: "Factoring works. Elliptic curves and AES do not.",
      note: "RSA signatures get rotated. RSA encryption without forward secrecy is urgent. Ed25519, ECDSA, and X25519 hold."
    },
    {
      id: "quantum",
      name: "Quantum computer (Shor) arrives",
      short: "Shor",
      blurb: "Shor breaks RSA and elliptic curves. Not AES, and not ML-KEM.",
      note: "Ed25519 and ECDSA go with RSA. A hybrid of X25519 and ML-KEM is what keeps a key exchange safe."
    },
    {
      id: "hndl",
      name: "Harvest now, decrypt later",
      short: "Harvest",
      blurb: "Traffic was recorded years ago. Someone will read it when they can.",
      note: "Signatures do not open old traffic. Recorded ECDHE and TLS 1.3 without ML-KEM do."
    }
  ];

  var KIND_LABEL = {
    signature: "Signature",
    kex: "Key exchange",
    pke: "Encrypted messages",
    symmetric: "Symmetric",
    wrap: "AES with a wrapped key"
  };

  function S(level, reason) {
    return { level: level, reason: reason };
  }

  function F(effort, rank, title, detail) {
    return { effort: effort, rank: rank, title: title, detail: detail };
  }

  var ASSETS = [
    {
      id: "ssh-attorneys",
      name: "Attorney SSH keys",
      where: "Four attorneys. Public keys sit in authorized_keys on the file server.",
      kind: "signature",
      defaultOption: "rsa2048",
      options: [
        {
          id: "rsa2048",
          label: "RSA-2048",
          detail: "Four RSA-2048 user keys. SSH uses them to prove who is logging in. They do not encrypt the session.",
          scores: {
            rsa: S("rotate", "A factoring break forges these logins going forward, and it does not decrypt old sessions."),
            quantum: S("rotate", "Shor forges RSA user keys, and switching them to Ed25519 does not survive this scenario."),
            hndl: S("safe", "A recorded SSH session is opened by the key exchange, not by the user key.")
          },
          fixes: {
            rsa: F("S", 60, "Replace the four attorney RSA keys with Ed25519", "Generate an Ed25519 key on each laptop, install the public key, and delete the RSA lines from authorized_keys. That answers the rumor. It does not answer Shor."),
            quantum: F("S", 60, "Retire the attorney RSA keys, and do not stop at Ed25519", "Remove the RSA keys for the rumor. OpenSSH's post-quantum work so far is the key exchange, mlkem768x25519-sha256, not a new user-key type. These logins stay forgeable under Shor.")
          }
        },
        {
          id: "ed25519",
          label: "Ed25519",
          detail: "Four Ed25519 user keys. A classical factoring break does not forge them.",
          scores: {
            rsa: S("safe", "Ed25519 is an elliptic-curve signature, so a factoring break does not forge these logins."),
            quantum: S("rotate", "Shor breaks Ed25519 too, so the swap off RSA fixed the rumor and left the logins forgeable."),
            hndl: S("safe", "The user key does not wrap recorded traffic, so harvest-now does not turn it into a decryption.")
          },
          fixes: {
            quantum: F("S", 61, "Do not treat the new Ed25519 attorney keys as post-quantum", "They are the right replacement for RSA under the rumor. Under Shor they are forgeable, and OpenSSH has no post-quantum user key to switch on this week. Put the hybrid key exchange on first.")
          }
        }
      ]
    },
    {
      id: "ssh-admins",
      name: "Admin SSH keys",
      where: "Two admin laptops, already on Ed25519. The other three staff have no server login.",
      kind: "signature",
      defaultOption: "ed25519",
      options: [
        {
          id: "ed25519",
          label: "Ed25519",
          detail: "Two Ed25519 admin keys. This is the row that looks finished if you only read the rumor.",
          scores: {
            rsa: S("safe", "These keys are already Ed25519, so the rumor does not forge an admin login."),
            quantum: S("rotate", "Shor forges Ed25519, so the keys that cleared the rumor are still forgeable when a quantum computer exists."),
            hndl: S("safe", "Admin keys authenticate new sessions. They do not decrypt a recording of an old one.")
          },
          fixes: {
            quantum: F("S", 62, "Keep the Ed25519 admin keys, and stop calling them the quantum fix", "They stay. The work under Shor is the hybrid key exchange on the servers, not another user-key format.")
          }
        },
        {
          id: "rsa2048",
          label: "RSA-2048",
          detail: "Two RSA-2048 admin keys. Worse than the Ed25519 pair you started with.",
          scores: {
            rsa: S("rotate", "Putting the admins back on RSA makes their logins forgeable under the rumor."),
            quantum: S("rotate", "Shor forges these RSA admin keys, and Ed25519 would not have saved them either."),
            hndl: S("safe", "The admin key is not what a recording needs. The key exchange is.")
          },
          fixes: {
            rsa: F("S", 63, "Move the two admin keys back to Ed25519", "That undoes the regression. It answers the rumor only."),
            quantum: F("S", 63, "Move the admins off RSA, then look at the key exchange", "Ed25519 is the rumor fix. mlkem768x25519-sha256 is the Shor fix for the session, and it does not make the user key post-quantum.")
          }
        }
      ]
    },
    {
      id: "ssh-host",
      name: "Server SSH host keys",
      where: "The file server and the portal jump host. Laptops trust the host key they saw last time.",
      kind: "signature",
      defaultOption: "rsa-on",
      options: [
        {
          id: "rsa-on",
          label: "RSA host keys on",
          detail: "ssh-rsa and rsa-sha2-256 are still offered, next to Ed25519. rsa-sha2-256 is still RSA. Disabling the old ssh-rsa name only drops SHA-1.",
          scores: {
            rsa: S("rotate", "A broken RSA host key lets someone impersonate the server on a new connection, not read old sessions."),
            quantum: S("rotate", "Shor forges an RSA host key, and an Ed25519-only host key falls to Shor as well."),
            hndl: S("safe", "A host-key signature does not decrypt a recorded session. Harvest-now follows the key exchange.")
          },
          fixes: {
            rsa: F("S", 50, "Disable every RSA SSH host key", "Leave ssh-ed25519, and turn off ssh-rsa and rsa-sha2-256 and rsa-sha2-512. Dropping only the SHA-1 name leaves RSA in place. This does not make the host key safe against Shor."),
            quantum: F("S", 64, "Disable RSA host keys, without pretending Ed25519 survives Shor", "Do the rumor cleanup. An active quantum attacker can still forge Ed25519 host keys. There is no mainstream post-quantum SSH host key to enable this week.")
          }
        },
        {
          id: "ed25519-only",
          label: "Ed25519 only",
          detail: "The servers offer an Ed25519 host key and no RSA host key algorithm.",
          scores: {
            rsa: S("safe", "No RSA host key is offered, and a factoring break does not forge Ed25519."),
            quantum: S("rotate", "Shor forges Ed25519 host keys too, so this setting answered the rumor and not a quantum computer."),
            hndl: S("safe", "Host authentication is not what opens a recording.")
          },
          fixes: {
            quantum: F("S", 65, "Leave the Ed25519 host keys, and enable the hybrid key exchange", "The host key stays forgeable under Shor. mlkem768x25519-sha256 is the switch that protects recorded SSH. OpenSSH does not yet have a post-quantum host key to turn on.")
          }
        }
      ]
    },
    {
      id: "ssh-kex",
      name: "SSH key exchange",
      where: "OpenSSH on the two office servers. This row, not the host key, decides whether a recorded session can be read.",
      kind: "kex",
      defaultOption: "curve25519",
      options: [
        {
          id: "curve25519",
          label: "X25519",
          detail: "curve25519-sha256. The session key is ephemeral X25519, so a later theft of the host key does not open old sessions.",
          scores: {
            rsa: S("safe", "This key exchange is not RSA, so breaking an RSA host key does not recover the session."),
            quantum: S("urgent", "Shor breaks X25519, the ephemeral public key is in the handshake, and forward secrecy does not stop that."),
            hndl: S("urgent", "A harvested X25519 handshake is readable by a later quantum computer, host key or not.")
          },
          fixes: {
            quantum: F("M", 15, "Prefer mlkem768x25519-sha256 on both office servers", "Use OpenSSH 10, or any build that offers mlkem768x25519-sha256, and put it first. Both sides need it. Ed25519 host keys can stay for the rumor. They do not clear this row. Older OpenSSH hybrids such as sntrup761x25519 are also not broken by Shor."),
            hndl: F("M", 15, "Treat recorded X25519 SSH as future-readable, and turn on the hybrid", "Rotate credentials that were typed or forwarded in those sessions. New sessions should use mlkem768x25519-sha256 so the next recording is not the same harvest.")
          }
        },
        {
          id: "group14",
          label: "Group 14 DH",
          detail: "diffie-hellman-group14-sha256, a 2048-bit finite-field group. It is not RSA. It is ephemeral, so a stolen host key does not open old sessions.",
          scores: {
            rsa: S("safe", "Finite-field Diffie-Hellman is not RSA, so this rumor does not break group 14."),
            quantum: S("urgent", "Shor breaks finite-field Diffie-Hellman as well as elliptic curves, so group 14 is not a shelter."),
            hndl: S("urgent", "A recorded group-14 handshake falls to Shor later, with no ML-KEM in the way.")
          },
          fixes: {
            quantum: F("M", 16, "Replace group 14 with mlkem768x25519-sha256", "Group 14 survived the rumor because it is not RSA. It does not survive Shor. Prefer the OpenSSH 10 hybrid on both sides."),
            hndl: F("M", 16, "Assume harvested group-14 sessions will open, and change the exchange", "Rotate secrets that crossed those sessions. Use mlkem768x25519-sha256 for new ones.")
          }
        },
        {
          id: "mlkem",
          label: "Hybrid ML-KEM",
          hybrid: true,
          detail: "mlkem768x25519-sha256, the hybrid in OpenSSH 10. The session key mixes ML-KEM-768 and X25519, and an attacker has to break both. When the peer is older, OpenSSH falls back, so check both sides.",
          scores: {
            rsa: S("safe", "The exchange is not RSA, so a factoring break does not recover the session key."),
            quantum: S("safe", "Shor can break the X25519 half and still cannot rebuild the session key without breaking ML-KEM."),
            hndl: S("safe", "A recording of this handshake stays unread unless ML-KEM falls too, and Shor does not do that.")
          },
          fixes: {}
        }
      ]
    },
    {
      id: "portal-leaf",
      name: "Client portal certificate",
      where: "portal.keystone.example, the leaf the browser sees. The portal is a small app the firm runs.",
      kind: "signature",
      defaultOption: "rsa",
      options: [
        {
          id: "rsa",
          label: "RSA-2048 leaf",
          detail: "RSA-2048 leaf. In TLS 1.3, and in TLS 1.2 with ECDHE, this key signs the handshake. It encrypts traffic only if a static RSA suite is still on, which is a separate row.",
          scores: {
            rsa: S("rotate", "A broken leaf can impersonate the portal on a new connection, and it does not decrypt sessions that used ECDHE."),
            quantum: S("rotate", "Shor forges an RSA leaf, and moving it to ECDSA first does not survive this scenario."),
            hndl: S("safe", "The leaf signature does not decrypt recorded application data. The key exchange does.")
          },
          fixes: {
            rsa: F("M", 80, "Reissue the portal leaf as ECDSA P-256", "That answers the rumor. ECDSA falls to Shor, and the key-exchange row is what decides old traffic. A longer RSA key is not the fix this board uses."),
            quantum: F("M", 80, "Reissue the leaf if you want, and do not call ECDSA post-quantum", "Ordinary browsers still will not trust a post-quantum web certificate for a small firm this week. Hybrid key exchange is the portal change that addresses Shor.")
          }
        },
        {
          id: "ecdsa",
          label: "ECDSA P-256",
          detail: "ECDSA P-256 leaf. The chain behind it is a separate row and may still be RSA.",
          scores: {
            rsa: S("safe", "ECDSA is not RSA, so this rumor does not forge the leaf."),
            quantum: S("rotate", "Shor forges ECDSA P-256, so the swap off RSA cleared the rumor and left the leaf forgeable."),
            hndl: S("safe", "A leaf signature still does not open recorded traffic.")
          },
          fixes: {
            quantum: F("M", 81, "Keep the ECDSA leaf, and do not treat it as the Shor fix", "It is the right rumor response. Web PKI does not have a post-quantum certificate you can turn on for ordinary clients this week.")
          }
        }
      ]
    },
    {
      id: "portal-chain",
      name: "Portal certificate chain",
      where: "The intermediates the portal serves beyond the leaf. Browsers trust these, so a break is wider than one hostname.",
      kind: "signature",
      defaultOption: "rsa-int",
      options: [
        {
          id: "rsa-int",
          label: "RSA intermediate",
          detail: "A public CA intermediate in the served chain is RSA-2048. An ECDSA leaf does not change that.",
          scores: {
            rsa: S("rotate", "A broken RSA intermediate can sign a new certificate for the portal, and it does not decrypt old ECDHE traffic."),
            quantum: S("rotate", "Shor forges that RSA intermediate, and an ECDSA-only chain fails the same way."),
            hndl: S("safe", "An intermediate signs certificates. It does not decrypt harvested sessions.")
          },
          fixes: {
            rsa: F("M", 90, "Ask the CA if any RSA key remains in the chain you serve", "Read the chain with openssl s_client and look at each certificate's public key, not only the leaf. Prefer a chain with no RSA keys for this rumor. That chain still falls to Shor."),
            quantum: F("M", 90, "Scan the chain, and expect every classical intermediate to fail Shor", "Removing RSA is the rumor cleanup. There is no CA chain a small firm can switch to this week that Shor cannot forge.")
          }
        },
        {
          id: "ecdsa-chain",
          label: "ECDSA chain",
          detail: "Every certificate in the served chain is ECDSA. No RSA key remains.",
          scores: {
            rsa: S("safe", "Nothing in the served chain is RSA, so the rumor does not forge these intermediates."),
            quantum: S("rotate", "Shor forges ECDSA intermediates, so removing RSA was the rumor fix and not a quantum migration."),
            hndl: S("safe", "Chain signatures do not open recorded traffic.")
          },
          fixes: {
            quantum: F("M", 91, "Keep the ECDSA chain, and do not describe it as post-quantum", "It is what you wanted for the rumor. Shor still forges it, and waiting on a post-quantum Web PKI is not a this-week switch.")
          }
        }
      ]
    },
    {
      id: "portal-kex",
      name: "Portal TLS key exchange",
      where: "The HTTPS listener on the client portal. The worst suite still enabled is the one that counts.",
      kind: "kex",
      defaultOption: "tls12-rsa",
      options: [
        {
          id: "tls12-rsa",
          label: "TLS 1.2 static RSA",
          detail: "A static RSA suite is still enabled, such as TLS_RSA_WITH_AES_128_GCM_SHA256. The premaster secret is encrypted to the certificate's RSA key. There is no forward secrecy. Most browsers would have used TLS 1.3. The old suite is still allowed.",
          scores: {
            rsa: S("urgent", "Recorded sessions that used this suite are readable if the RSA certificate falls, because the session secret was encrypted to it."),
            quantum: S("urgent", "Shor breaks this RSA key exchange, and there was no ephemeral key to save the recording."),
            hndl: S("urgent", "This is the plain harvest: a recording plus a later break of the RSA key reads the session.")
          },
          fixes: {
            rsa: F("M", 10, "Disable static RSA key exchange and rotate secrets that used it", "Turn off TLS_RSA suites and prefer TLS 1.3. Then rotate client passwords, invite links, and document tokens that crossed the portal while the old suite was allowed. Those sessions had no forward secrecy. ECDHE would have prevented this particular exposure."),
            quantum: F("M", 10, "Drop static RSA, then require the hybrid group X25519MLKEM768", "Disabling RSA key exchange is not enough. TLS 1.3 with only X25519 still falls to Shor. Recent Chrome and Firefox offer X25519MLKEM768 by default. The server has to accept it. Also rotate secrets that already used the static RSA suite."),
            hndl: F("M", 10, "Treat recorded static-RSA portal sessions as exposed", "Rotate the secrets that moved in them. Forward secrecy was never there. New sessions need a hybrid key exchange or the next recording is the same problem under Shor.")
          }
        },
        {
          id: "tls12-ecdhe",
          label: "TLS 1.2 ECDHE",
          detail: "TLS 1.2 with ECDHE only. The certificate signs the handshake. The session key is ephemeral elliptic-curve Diffie-Hellman.",
          scores: {
            rsa: S("safe", "Forward secrecy holds: the session key was never encrypted to the RSA certificate, so the rumor does not read old sessions."),
            quantum: S("urgent", "Shor breaks the ephemeral ECDHE in the handshake, and forward secrecy does not apply because the attacker never needed the certificate key."),
            hndl: S("urgent", "Harvested ECDHE is exposed to a future quantum computer. Forward secrecy stops a stolen certificate, not Shor.")
          },
          fixes: {
            quantum: F("S", 12, "Keep ECDHE, and add the hybrid group X25519MLKEM768", "Forward secrecy already handled a stolen RSA certificate. It does not handle Shor. An ECDSA certificate does not change this row."),
            hndl: F("S", 12, "Assume harvested ECDHE portal traffic will be readable", "Rotate secrets that crossed it if this scenario is the one you are planning for. Enable X25519MLKEM768 so new handshakes are not the same harvest.")
          }
        },
        {
          id: "tls13",
          label: "TLS 1.3 X25519",
          detail: "TLS 1.3 with X25519 only. TLS 1.3 has no static RSA key exchange. The certificate only signs.",
          scores: {
            rsa: S("safe", "TLS 1.3 never encrypts the session to the RSA certificate, so a classical RSA break does not read it."),
            quantum: S("urgent", "Shor breaks the X25519 share inside a TLS 1.3 handshake, so TLS 1.3 plus an ECDSA cert answers the rumor and not Shor."),
            hndl: S("urgent", "A recording of TLS 1.3 with only X25519 is harvest-now material, forward secrecy included.")
          },
          fixes: {
            quantum: F("S", 13, "Confirm the portal negotiates X25519MLKEM768, not only X25519", "Recent Chrome and Firefox offer the hybrid by default. If the server never selects it, clients fall back to X25519 and this row stays urgent. The certificate algorithm does not select the group."),
            hndl: F("S", 13, "Treat recorded TLS 1.3 X25519 sessions as future-readable", "Forward secrecy does not block Shor on the ephemeral share that was recorded. Turn on X25519MLKEM768 for new sessions, and rotate secrets that crossed the old ones if you are acting on this scenario.")
          }
        },
        {
          id: "hybrid",
          label: "TLS 1.3 hybrid",
          hybrid: true,
          detail: "TLS 1.3 with the hybrid group X25519MLKEM768. The session key mixes X25519 and ML-KEM-768. Recent Chrome and Firefox offer it by default. The server still has to accept it.",
          scores: {
            rsa: S("safe", "This is not an RSA key exchange, so a factoring break does not read the session."),
            quantum: S("safe", "Shor can remove the X25519 half and still cannot recover the session key without breaking ML-KEM-768."),
            hndl: S("safe", "A recorded hybrid handshake stays unread unless ML-KEM falls too, which is the harvest-now property Shor does not remove.")
          },
          fixes: {}
        }
      ]
    },
    {
      id: "portal-jwt",
      name: "Portal login tokens",
      where: "Session tokens for clients and staff. The payload is readable by anyone who has the token.",
      kind: "signature",
      defaultOption: "rs256",
      options: [
        {
          id: "rs256",
          label: "RS256",
          detail: "RS256, which is RSASSA-PKCS1-v1_5 with SHA-256. The token is signed, not encrypted. This is not a JWE.",
          scores: {
            rsa: S("rotate", "A broken RSA key forges new login tokens, and the old tokens were never encrypted, so there is no archive to decrypt."),
            quantum: S("rotate", "Shor forges RS256, and ES256 or EdDSA would fail this scenario too."),
            hndl: S("safe", "A recorded JWT is not a sealed message. The channel it traveled in is the TLS row.")
          },
          fixes: {
            rsa: F("S", 40, "Stop accepting RS256 and invalidate live portal sessions", "Reissue tokens with ES256 or EdDSA. That answers the rumor. It is not a post-quantum signature. Do not spend the week hunting old tokens for a leak the signature never prevented."),
            quantum: F("S", 70, "Invalidate portal sessions if Shor is actually here, and do not stop at ES256", "ES256 and EdDSA are forgeable under Shor. ML-DSA is the NIST signature, and it is not a drop-in JWT alg in ordinary portal libraries this week. Forgery is forward. Old tokens were not ciphertext.")
          }
        },
        {
          id: "es256",
          label: "ES256",
          detail: "ES256, ECDSA on P-256, still a signature and not encryption.",
          scores: {
            rsa: S("safe", "ES256 is not RSA, so this rumor does not forge portal tokens."),
            quantum: S("rotate", "Shor forges ECDSA, so ES256 fixed the rumor and stays forgeable here."),
            hndl: S("safe", "The token is still a signature, not a seal, so a recording does not become a decryption.")
          },
          fixes: {
            quantum: F("S", 71, "Do not treat ES256 portal tokens as post-quantum", "They are the rumor fix. Under Shor, invalidate sessions and plan on ML-DSA rather than another elliptic curve. History of the tokens is not a decryption event.")
          }
        },
        {
          id: "eddsa",
          label: "EdDSA",
          detail: "EdDSA on Ed25519. Signed, not encrypted.",
          scores: {
            rsa: S("safe", "Ed25519 is not RSA, so this rumor does not forge the tokens."),
            quantum: S("rotate", "Shor forges Ed25519 signatures, so EdDSA has the same hole as ES256."),
            hndl: S("safe", "Harvest-now does not decrypt a signed token, because it was never encrypted.")
          },
          fixes: {
            quantum: F("S", 72, "Do not treat EdDSA portal tokens as the Shor fix", "Same limit as ES256. Rotate trust going forward. There is no sealed history to open.")
          }
        }
      ]
    },
    {
      id: "email-counsel",
      name: "Mail to opposing counsel",
      where: "Threads that include client facts, settlement numbers, and portal links.",
      kind: "pke",
      defaultOption: "smime-rsa",
      options: [
        {
          id: "smime-rsa",
          label: "RSA S/MIME",
          detail: "S/MIME with RSA-2048. A symmetric message key is encrypted to a long-term RSA key. There is no forward secrecy. OpenPGP with an RSA key is the same shape.",
          scores: {
            rsa: S("urgent", "If that RSA key falls, the old thread is readable, not only the next message."),
            quantum: S("urgent", "Shor reads the same RSA mail archive, and moving it to Curve25519 first does not clear this scenario."),
            hndl: S("urgent", "The messages were harvested when they were sent, and there is no ephemeral key in classic RSA mail.")
          },
          fixes: {
            rsa: F("S", 20, "Stop putting client facts in RSA mail, and rotate what the thread still unlocks", "Move those conversations to Signal. Treat the old thread as exposed under this rumor: rotate portal links, one-time codes, and any settlement detail that is still live. Re-encrypting a copy you already sent does not unread someone else's mailbox."),
            quantum: F("S", 20, "Get client facts out of RSA mail before you debate elliptic-curve PGP", "Curve25519 mail fails Shor too, including the archive. Signal's current hybrid is the practical replacement. Rotate secrets the old thread still exposes."),
            hndl: F("S", 20, "Assume the harvested RSA thread will be readable", "Rotate what is still sensitive. A new algorithm does not seal messages that were already sent under RSA.")
          }
        },
        {
          id: "pgp-x25519",
          label: "PGP X25519",
          detail: "OpenPGP with a Curve25519 encryption key. The message key is wrapped under a long-term key. Still no forward secrecy.",
          scores: {
            rsa: S("safe", "The wrapping key is X25519, not RSA, so this rumor does not open the mail."),
            quantum: S("urgent", "Shor breaks Curve25519, and long-term ECC mail has no forward secrecy, so the archive falls with the key."),
            hndl: S("urgent", "Harvested Curve25519 mail is readable once Shor can run. The recording and the long-term public key are enough.")
          },
          fixes: {
            quantum: F("S", 21, "Do not leave client facts in Curve25519 mail under Shor", "Leaving RSA fixed the rumor. It did not give the thread forward secrecy or a post-quantum wrap. Move new threads to Signal and treat the old ECC archive as exposed in this scenario."),
            hndl: F("S", 21, "Treat harvested Curve25519 mail as future-readable", "Same archive problem as RSA mail, one algorithm later. Rotate what the old messages still reveal.")
          }
        },
        {
          id: "signal-instead",
          label: "Use Signal",
          detail: "Client facts are not in email. Those conversations are on Signal, which has its own row.",
          scores: {
            rsa: S("safe", "The sensitive thread is not encrypted to an RSA key."),
            quantum: S("safe", "Nothing in this mailbox is sealed with RSA or with a long-term elliptic curve. Signal is scored on its own row."),
            hndl: S("safe", "There is no harvested counsel thread on this row. Old messages, if they were already sent, are not undone by a policy.")
          },
          fixes: {}
        }
      ]
    },
    {
      id: "app-updates",
      name: "Case-management updates",
      where: "The SaaS case-management app's auto-update, installed on every staff machine. The firm cannot re-sign the vendor's packages.",
      kind: "signature",
      defaultOption: "rsa",
      options: [
        {
          id: "rsa",
          label: "RSA-signed",
          detail: "Packages signed with RSA-2048. The signature says who built the package. It does not encrypt it.",
          scores: {
            rsa: S("rotate", "A broken signing key means a forged update going forward, and it does not decrypt copies already installed."),
            quantum: S("rotate", "Shor forges RSA update signatures, and an Ed25519 signature fails this scenario too."),
            hndl: S("safe", "A harvested installer was not secret because of RSA, and a recording does not become a new forged package.")
          },
          fixes: {
            rsa: F("M", 70, "Treat RSA-signed updates as untrusted until the vendor can do better", "Open a ticket. Ask for an Ed25519 or ECDSA signature you can check. Do not install a build whose only signature is RSA while you are acting on this rumor. Already-installed files are not suddenly readable."),
            quantum: F("M", 73, "Ask the vendor for a signature you can revoke, not for Ed25519 as the last step", "Ed25519 answers the rumor and falls to Shor. The near action is to be able to stop a bad update. Forgery is forward. Installed binaries are not an archive the signature decrypts.")
          }
        },
        {
          id: "ed25519",
          label: "Ed25519-signed",
          detail: "Packages signed with Ed25519.",
          scores: {
            rsa: S("safe", "Ed25519 signatures are not RSA, so this rumor does not forge the updater."),
            quantum: S("rotate", "Shor forges Ed25519, so the rumor is handled and a quantum attacker who can sign updates is not."),
            hndl: S("safe", "There is nothing historical to decrypt. The package was signed, not sealed.")
          },
          fixes: {
            quantum: F("M", 74, "Keep verifying updates, and do not call the Ed25519 signature post-quantum", "A forged update is a going-forward event. The vendor does not have a mainstream post-quantum code-signing switch for this app this week.")
          }
        }
      ]
    },
    {
      id: "vpn",
      name: "Office VPN",
      where: "What attorneys use from home to reach the file server.",
      kind: "kex",
      defaultOption: "wireguard",
      options: [
        {
          id: "wireguard",
          label: "WireGuard",
          detail: "WireGuard. The handshake is Noise over X25519. No RSA. Upstream WireGuard has no ML-KEM.",
          scores: {
            rsa: S("safe", "WireGuard does not use RSA, so a factoring break does not read these tunnels."),
            quantum: S("urgent", "Shor breaks the X25519 handshake, so replacing an RSA VPN with WireGuard fixed the rumor and not Shor."),
            hndl: S("urgent", "A harvested WireGuard handshake is X25519, and a later quantum computer can recover it.")
          },
          fixes: {
            quantum: F("L", 25, "Plan a VPN that actually runs a hybrid key exchange", "WireGuard's X25519 handshake is not enough under Shor. Look for IKEv2 with an additional ML-KEM exchange, the mechanism in RFC 9370, and check a debug log that both exchanges ran. A brochure is not a negotiation."),
            hndl: F("L", 25, "Assume recorded WireGuard tunnels will open under Shor", "Rotate passwords that traveled inside them if you are acting on harvest-now. A hybrid exchange is what keeps the next recording sealed, and it is a vendor change, not a checkbox in upstream WireGuard.")
          }
        },
        {
          id: "openvpn-rsa",
          label: "OpenVPN static RSA",
          detail: "An older OpenVPN profile: TLS 1.2 with static RSA key exchange. No forward secrecy.",
          scores: {
            rsa: S("urgent", "The tunnel key was encrypted to an RSA certificate, so recorded VPN sessions are readable under this rumor."),
            quantum: S("urgent", "Shor breaks that RSA key exchange as well, recordings included."),
            hndl: S("urgent", "A recording plus the RSA key is the whole tunnel. There was no ephemeral key.")
          },
          fixes: {
            rsa: F("M", 24, "Retire the static-RSA VPN profile and rotate what crossed it", "Recorded sessions had no forward secrecy. A move to WireGuard answers the rumor and still fails Shor. Say that out loud when you pick the replacement."),
            quantum: F("L", 24, "Leave static RSA and do not stop at WireGuard", "Both fail here. A hybrid IKE is the shape that holds, and it is a vendor project."),
            hndl: F("M", 24, "Treat recorded static-RSA VPN sessions as exposed", "Rotate credentials that used the tunnel. New profiles should not wrap the tunnel key in RSA.")
          }
        },
        {
          id: "ike-hybrid",
          label: "IKEv2 hybrid",
          hybrid: true,
          detail: "IKEv2 with an additional hybrid exchange, X25519 plus ML-KEM, using the multiple-key-exchange mechanism in RFC 9370. Both shares have to fall. Many small-office products still do not offer this.",
          scores: {
            rsa: S("safe", "The key exchange is not RSA, so the rumor does not read the tunnel."),
            quantum: S("safe", "Shor can break the X25519 share and still needs ML-KEM, which Shor does not break."),
            hndl: S("safe", "A recording of a hybrid IKE handshake is not opened by Shor alone.")
          },
          fixes: {}
        }
      ]
    },
    {
      id: "laptops",
      name: "Staff laptops",
      where: "Nine laptops. FileVault on the Macs, BitLocker on the Windows machines.",
      kind: "symmetric",
      defaultOption: "aes",
      options: [
        {
          id: "aes",
          label: "AES, device only",
          detail: "AES-XTS. The disk key comes from the login passphrase and is sealed by the TPM or Secure Enclave. A personal recovery key is on paper in the office safe. It is not wrapped in RSA. Grover's algorithm is a reason to prefer AES-256. It is not a way to read these disks.",
          scores: {
            rsa: S("safe", "AES is not broken by a factoring attack, and this disk key is not wrapped in RSA."),
            quantum: S("safe", "Shor does not break AES, and no RSA or elliptic-curve wrap is holding the disk key."),
            hndl: S("safe", "A network recording does not include the disk. The key never left the machine as RSA ciphertext.")
          },
          fixes: {}
        },
        {
          id: "rsa-escrow",
          label: "AES, RSA escrow",
          detail: "The disk is still AES-XTS. A copy of the recovery key is encrypted to the firm's RSA-2048 escrow certificate. An institutional FileVault recovery key is often this shape. The paper key in the safe is not.",
          scores: {
            rsa: S("urgent", "AES holds, and the RSA escrow does not, so the recovery key opens the disk without anyone breaking AES."),
            quantum: S("urgent", "Shor breaks the RSA escrow, and the disk cipher is still AES."),
            hndl: S("urgent", "The escrow blob is stored ciphertext. Whoever copied it can open it when RSA falls, then unlock the laptop.")
          },
          fixes: {
            rsa: F("M", 32, "Stop escrowing laptop recovery keys under RSA", "Keep AES. Put the recovery key on paper in the safe, or another wrap that is not RSA. If an attacker already has the RSA escrow blob, destroying it locally does not unread their copy. Treat those laptops' recovery as exposed under this rumor."),
            quantum: F("M", 32, "Remove the RSA escrow even though you are worried about Shor", "The disk key's problem is the wrap, not AES. A Curve25519 wrap would clear the rumor and fail Shor. A passphrase in the safe does neither."),
            hndl: F("M", 32, "Treat harvested RSA recovery blobs as the laptop key", "AES did not have to fall. Rotate the recovery material and stop publishing an RSA-wrapped copy.")
          }
        }
      ]
    },
    {
      id: "vault",
      name: "Password manager",
      where: "Shared admin passwords for the portal, the VPN, and the case-management SaaS.",
      kind: "symmetric",
      defaultOption: "aes",
      options: [
        {
          id: "aes",
          label: "AES, password",
          detail: "AES-256-GCM. The vault key is derived from the master password. This firm's copy has no RSA recovery key. Some products wrap a sharing or emergency key with RSA. If yours does, that copy is the other toggle.",
          scores: {
            rsa: S("safe", "The vault key comes from the master password, so a broken RSA key does not open it."),
            quantum: S("safe", "Shor does not break AES or the password hash, and nothing here is wrapped in elliptic curve either."),
            hndl: S("safe", "A recording of unrelated traffic does not contain the vault key. The secret is the master password.")
          },
          fixes: {}
        },
        {
          id: "rsa-recovery",
          label: "AES, RSA recovery",
          detail: "The vault is AES-256-GCM, and a recovery copy of the vault key is encrypted to an RSA-2048 public key kept with the vendor or in email.",
          scores: {
            rsa: S("urgent", "The AES vault holds, and the RSA recovery copy does not, so that blob is enough to open it."),
            quantum: S("urgent", "Shor unwraps the RSA recovery key. The vault cipher never had to fail."),
            hndl: S("urgent", "The recovery blob is the harvested ciphertext. A later RSA break opens the vault.")
          },
          fixes: {
            rsa: F("M", 33, "Remove the RSA recovery copy of the vault key", "Keep the AES vault and the master password. A recovery copy encrypted to RSA inherits the rumor. If that blob already sits in someone else's mailbox, treat the vault as exposed and rotate the passwords in it."),
            quantum: F("M", 33, "Remove any public-key recovery wrap, not only RSA", "An X25519 recovery copy clears the rumor and fails Shor. A master password with no wrapped copy holds in both."),
            hndl: F("M", 33, "Assume a harvested RSA recovery blob opens the vault later", "Rotate the passwords the vault was protecting. Stop storing a wrapped copy next to it.")
          }
        }
      ]
    },
    {
      id: "backups",
      name: "Offsite backups",
      where: "Nightly backups of the case files. The ciphertext and the wrapped key sit together at the backup store.",
      kind: "wrap",
      defaultOption: "rsa-wrap",
      options: [
        {
          id: "rsa-wrap",
          label: "AES, RSA wrap",
          detail: "File contents are AES-256. The data key is wrapped with the firm's RSA-2048 backup key, and the wrapped key is stored beside the ciphertext.",
          scores: {
            rsa: S("urgent", "AES did not fail, and the RSA wrap did, so factoring that key reads every backup."),
            quantum: S("urgent", "Shor unwraps the RSA key, and an X25519 wrap would clear the rumor and fail here too."),
            hndl: S("urgent", "The archive is already the harvest: ciphertext and wrapped key, stored together, with no forward secrecy.")
          },
          fixes: {
            rsa: F("M", 30, "Stop wrapping backup keys with RSA, and treat the old archive as exposed", "New backups can use a passphrase kept in the office safe. Re-encrypting a fresh copy does not unread an offsite blob an attacker already has. Under this rumor, assume the stored archive opens."),
            quantum: F("M", 30, "Change the backup wrap to a passphrase, not to X25519", "Leaving RSA for elliptic curve fixes the rumor only. The AES layer was never the hole. A passphrase that is not stored with the ciphertext holds under Shor."),
            hndl: F("M", 30, "Treat the offsite archive as future-readable", "The wrapped RSA key is sitting on the ciphertext. A later break opens it. New backups should not repeat that wrap.")
          }
        },
        {
          id: "x25519-wrap",
          label: "AES, X25519 wrap",
          detail: "AES-256 contents. The data key is wrapped with X25519 under a long-term key, and the wrap is stored with the backup.",
          scores: {
            rsa: S("safe", "The wrap is elliptic-curve, not RSA, so this rumor does not unwrap the archive."),
            quantum: S("urgent", "Shor breaks X25519, so the AES archive is only as secret as a wrap this scenario removes."),
            hndl: S("urgent", "The X25519 wrap is stored with the backup, and a later quantum computer unwraps it.")
          },
          fixes: {
            quantum: F("M", 31, "Replace the X25519 backup wrap with a passphrase kept offline", "The rumor is already handled. Shor is not. Do not store the new secret beside the ciphertext."),
            hndl: F("M", 31, "Treat X25519-wrapped backups as harvest-now", "Same storage problem as the RSA wrap, one algorithm later. A passphrase in the safe is the version that stays sealed.")
          }
        },
        {
          id: "passphrase",
          label: "AES, passphrase",
          detail: "AES-256 data key, derived from a passphrase written on paper in the office safe. The passphrase is not in the offsite store. No public-key wrap.",
          scores: {
            rsa: S("safe", "Nothing in the wrap is RSA, so the rumor does not open the archive."),
            quantum: S("safe", "Shor has no public key to attack here. The secret is the passphrase, and it is not stored with the ciphertext."),
            hndl: S("safe", "A harvested backup blob does not include the passphrase, so there is no key exchange to break later.")
          },
          fixes: {}
        }
      ]
    },
    {
      id: "signal",
      name: "Signal client chats",
      where: "Sensitive client chats the attorneys do not want in email. Current app, on phones they control.",
      kind: "kex",
      defaultOption: "pqxdh",
      options: [
        {
          id: "pqxdh",
          label: "PQXDH hybrid",
          hybrid: true,
          detail: "Current Signal. New chats use PQXDH: X25519 mixed with Kyber-1024, the post-quantum KEM in Signal's spec. ML-KEM is the NIST standard that came from Kyber. The Double Ratchet runs after that. Later ratchet steps still use X25519, which Signal has treated as a remaining limit, not as a reason to go back to RSA email. Chats from before PQXDH in 2023 were X25519 only.",
          scores: {
            rsa: S("safe", "Signal is not RSA, so the rumor does not read these chats."),
            quantum: S("safe", "Shor can break the X25519 half of the first agreement and still needs the Kyber half, which Shor does not break."),
            hndl: S("safe", "A recording of a PQXDH handshake is not opened by Shor alone. Pre-2023 X25519-only chats are the other toggle.")
          },
          fixes: {}
        },
        {
          id: "x25519-only",
          label: "X25519 only",
          detail: "A phone that never picked up PQXDH, so the handshake is X25519 only. This matches Signal chats from before the 2023 rollout.",
          scores: {
            rsa: S("safe", "The handshake is X25519, not RSA, so the rumor does not read it."),
            quantum: S("urgent", "Shor breaks X25519-only Signal, because the Kyber half of PQXDH is missing."),
            hndl: S("urgent", "A harvested X25519-only chat is readable by a later quantum computer. Updating the app does not rewrite that recording.")
          },
          fixes: {
            quantum: F("S", 22, "Update the phones so new chats use PQXDH", "That puts Kyber back on the first agreement. It does not make an old X25519 recording secret. Do not replace these chats with RSA email."),
            hndl: F("S", 22, "Treat pre-PQXDH Signal recordings as harvest-now", "New chats on current Signal are a different row. The old recording does not gain a Kyber share after the fact. Rotate anything that thread still exposes.")
          }
        }
      ]
    }
  ];

  function findAsset(id) {
    var i;
    for (i = 0; i < ASSETS.length; i++) {
      if (ASSETS[i].id === id) return ASSETS[i];
    }
    return null;
  }

  function findOption(asset, optionId) {
    var i;
    var options = asset.options;
    for (i = 0; i < options.length; i++) {
      if (options[i].id === optionId) return options[i];
    }
    return options[0];
  }

  function defaultChoices() {
    var choices = {};
    ASSETS.forEach(function (asset) {
      choices[asset.id] = asset.defaultOption;
    });
    return choices;
  }

  function defaultState() {
    return {
      scenario: "rsa",
      filter: "all",
      choices: defaultChoices()
    };
  }

  function badgeFor(option) {
    var rumor = option.scores.rsa.level;
    var shor = option.scores.quantum.level;
    if (rumor === "safe" && shor !== "safe") return "Clears the rumor only";
    if (shor !== "safe") return "Also fails under Shor";
    return "Not broken by Shor";
  }

  function levelsFor(assetId, optionId) {
    var option = findOption(findAsset(assetId), optionId);
    return {
      rsa: option.scores.rsa.level,
      quantum: option.scores.quantum.level,
      hndl: option.scores.hndl.level
    };
  }

  function lessonRow(assetId, optionId, label, selectedId) {
    var option = findOption(findAsset(assetId), optionId);
    return {
      id: optionId,
      label: label,
      levels: levelsFor(assetId, optionId),
      badge: badgeFor(option),
      selected: selectedId === optionId
    };
  }

  function buildLessons(choices) {
    var attorney = choices["ssh-attorneys"];
    var backup = choices.backups;
    var jwt = choices["portal-jwt"];
    var attorneyOption = findOption(findAsset("ssh-attorneys"), attorney);
    var backupOption = findOption(findAsset("backups"), backup);
    return {
      ecc: {
        title: "Ed25519 fixes the rumor, not Shor",
        text: "Moving RSA to Ed25519 or ECDSA clears scenario A and stays broken in scenario B. Hybrid key exchange is the row that stays safe. ML-KEM is a lattice scheme, FIPS 203. Shor does not apply to it. That is a different problem, not a promise that nothing else ever will.",
        rows: [
          lessonRow("ssh-attorneys", "ed25519", "Ed25519 SSH user key", attorney),
          lessonRow("ssh-kex", "mlkem", "mlkem768x25519 key exchange", choices["ssh-kex"])
        ],
        current: "Attorney keys are currently " + attorneyOption.label + ". " + attorneyOption.scores.quantum.reason
      },
      fs: {
        title: "Forward secrecy is not a quantum shield",
        text: "Static RSA key exchange encrypts the session to the certificate, so a later break of that key reads old traffic. ECDHE and TLS 1.3 do not. They still fall to Shor, because the ephemeral public key is in the recording. Forward secrecy stops a stolen long-term key. It does not stop an algorithm break of the exchange itself.",
        rows: [
          lessonRow("portal-kex", "tls12-rsa", "TLS 1.2 static RSA", choices["portal-kex"]),
          lessonRow("portal-kex", "tls12-ecdhe", "TLS 1.2 ECDHE", choices["portal-kex"]),
          lessonRow("portal-kex", "tls13", "TLS 1.3 X25519", choices["portal-kex"]),
          lessonRow("portal-kex", "hybrid", "TLS 1.3 hybrid X25519+ML-KEM", choices["portal-kex"])
        ],
        current: "The portal is currently " + findOption(findAsset("portal-kex"), choices["portal-kex"]).label + "."
      },
      aes: {
        title: "AES is fine, until the key is wrapped",
        text: "FileVault, BitLocker, and a password vault keyed from a passphrase do not fall to RSA or to Shor. An AES archive whose key is wrapped or escrowed with RSA inherits that wrap. Wrapping it with X25519 instead clears the rumor only.",
        rows: [
          lessonRow("laptops", "aes", "Laptop disks, no RSA wrap", choices.laptops),
          lessonRow("backups", "rsa-wrap", "Backups wrapped with RSA", backup),
          lessonRow("backups", "x25519-wrap", "Backups wrapped with X25519", backup),
          lessonRow("backups", "passphrase", "Backups, passphrase in the safe", backup)
        ],
        current: "Backups are currently " + backupOption.label + ". " + backupOption.scores.rsa.reason
      },
      sig: {
        title: "A signature forges the future. It does not decrypt the past.",
        text: "JWTs on this board are signed, not encrypted. A broken signing key means someone can mint a new login or a new update. It does not open old mail, old TLS, or old files. Rotate the key. Do not treat the history as a leak the signature was hiding. Harvest-now leaves these rows safe on purpose.",
        rows: [
          lessonRow("portal-jwt", "rs256", "Portal JWT, RS256", jwt),
          lessonRow("portal-jwt", "es256", "Portal JWT, ES256", jwt),
          lessonRow("portal-jwt", "eddsa", "Portal JWT, EdDSA", jwt)
        ],
        current: "Login tokens are currently " + findOption(findAsset("portal-jwt"), jwt).label + "."
      }
    };
  }

  function evaluate(state) {
    var scenario = state && state.scenario ? state.scenario : "rsa";
    var choices = Object.assign(defaultChoices(), (state && state.choices) || {});
    var rows = ASSETS.map(function (asset) {
      var option = findOption(asset, choices[asset.id]);
      var score = option.scores[scenario];
      var fix = score.level === "safe" ? null : (option.fixes[scenario] || null);
      return {
        id: asset.id,
        name: asset.name,
        where: asset.where,
        kind: asset.kind,
        kindLabel: KIND_LABEL[asset.kind],
        optionId: option.id,
        optionLabel: option.label,
        detail: option.detail,
        level: score.level,
        reason: score.reason,
        badge: badgeFor(option),
        hybrid: !!option.hybrid,
        options: asset.options.map(function (item) {
          return { id: item.id, label: item.label };
        }),
        fix: fix
      };
    });
    var counts = { urgent: 0, rotate: 0, safe: 0 };
    rows.forEach(function (row) {
      counts[row.level] += 1;
    });
    var actions = [];
    rows.forEach(function (row) {
      if (!row.fix) return;
      actions.push({
        id: row.id,
        name: row.name,
        level: row.level,
        effort: row.fix.effort,
        rank: row.fix.rank,
        title: row.fix.title,
        detail: row.fix.detail
      });
    });
    actions.sort(function (a, b) {
      var levelWeight = { urgent: 0, rotate: 1, safe: 2 };
      if (levelWeight[a.level] !== levelWeight[b.level]) {
        return levelWeight[a.level] - levelWeight[b.level];
      }
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.name < b.name ? -1 : 1;
    });
    var scenarioMeta = SCENARIOS.filter(function (item) { return item.id === scenario; })[0];
    return {
      scenario: scenario,
      scenarioName: scenarioMeta.name,
      scenarioNote: scenarioMeta.note,
      rows: rows,
      counts: counts,
      total: rows.length,
      need: counts.urgent + counts.rotate,
      actions: actions,
      top: actions.slice(0, 5),
      lessons: buildLessons(choices)
    };
  }

  globalThis.RsaTriage = {
    ORG: ORG,
    SOURCE: SOURCE,
    SCENARIOS: SCENARIOS,
    ASSETS: ASSETS,
    evaluate: evaluate,
    defaultState: defaultState,
    defaultChoices: defaultChoices,
    badgeFor: badgeFor,
    levelsFor: levelsFor
  };
})();
