import type {
  ArrowElement,
  CanvasElement,
  CodeBlockElement,
  MindmapNodeElement,
  StickyElement,
  TextElement,
} from "@unamed/shared";
import { createElement, layoutMindmapTree } from "@/engine";

export type TemplateCategory = "Architecture" | "Engineering" | "Product" | "Brainstorm" | "Design";
export type TemplateComplexity = "Standard" | "Advanced" | "Enterprise";

export interface BoardTemplate {
  id: string;
  title: string;
  category: TemplateCategory;
  complexity: TemplateComplexity;
  tags: string[];
  description: string;
  buildElements: () => CanvasElement[];
}

function boxWithLabel(
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  bg: string,
  shape: "rectangle" | "ellipse" | "diamond" = "rectangle",
  stroke = "#18181B",
  textColor?: string,
  roughness = 0,
): [CanvasElement, TextElement] {
  const el = createElement(shape, { x, y, width: w, height: h });
  el.backgroundColor = bg;
  el.strokeColor = stroke;
  el.roughness = roughness;
  el.roundness = shape === "rectangle" ? 10 : 8;
  const txt = createElement("text", { x, y, width: w, height: h, text }) as TextElement;
  txt.containerId = el.id;
  txt.fontSize = 12;
  txt.strokeColor = textColor ?? (stroke === "#FFFFFF" ? "#FFFFFF" : "#18181B");
  txt.textAlign = "center";
  txt.verticalAlign = "middle";
  txt.autoResize = false;
  el.boundElements = [{ id: txt.id, type: "text" }];
  return [el, txt];
}

function zoneFrame(x: number, y: number, w: number, h: number, text: string): CanvasElement {
  const f = createElement("frame", { x, y, width: w, height: h, text });
  f.strokeColor = "#A1A1AA";
  f.roughness = 0;
  return f;
}

function codeCard(
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  language: CodeBlockElement["language"] = "ts",
): CodeBlockElement {
  const block = createElement("code-block", { x, y, width: w, height: h, text }) as CodeBlockElement;
  block.language = language;
  return block;
}

function stickyNote(
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  bg: string,
  votes: string[] = [],
): StickyElement {
  const s = createElement("sticky", { x, y, width: w, height: h, text }) as StickyElement;
  s.backgroundColor = bg;
  s.votes = votes;
  return s;
}

function connectArrow(
  a: CanvasElement,
  b: CanvasElement,
  label?: string,
  stroke = "#EB9B16",
  routing: "straight" | "curved" | "elbowed" = "elbowed",
): ArrowElement {
  const sx = a.x + a.width;
  const sy = a.y + a.height / 2;
  const ex = b.x;
  const ey = b.y + b.height / 2;
  const arr = createElement("arrow", {
    x: sx,
    y: sy,
    width: Math.abs(ex - sx),
    height: Math.abs(ey - sy),
    points: [
      [0, 0],
      [ex - sx, ey - sy],
    ],
  }) as ArrowElement;
  arr.startBinding = { elementId: a.id, focus: 0, gap: 6 };
  arr.endBinding = { elementId: b.id, focus: 0, gap: 6 };
  arr.strokeColor = stroke;
  arr.roughness = 0;
  arr.routing = routing;
  arr.elbowed = routing === "elbowed";
  if (label) arr.label = label;
  return arr;
}

function verticalArrow(
  top: CanvasElement,
  bottom: CanvasElement,
  label?: string,
  stroke = "#52525B",
): ArrowElement {
  const sx = top.x + top.width / 2;
  const sy = top.y + top.height;
  const ex = bottom.x + bottom.width / 2;
  const ey = bottom.y;
  const arr = createElement("arrow", {
    x: sx,
    y: sy,
    width: Math.abs(ex - sx),
    height: Math.abs(ey - sy),
    points: [
      [0, 0],
      [ex - sx, ey - sy],
    ],
  }) as ArrowElement;
  arr.startBinding = { elementId: top.id, focus: 0, gap: 6 };
  arr.endBinding = { elementId: bottom.id, focus: 0, gap: 6 };
  arr.strokeColor = stroke;
  arr.roughness = 0;
  if (label) arr.label = label;
  return arr;
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: "tpl-event-microservices",
    title: "Event-Driven Microservices & Kafka Cloud",
    category: "Architecture",
    complexity: "Enterprise",
    tags: ["Kafka", "API Gateway", "Redis", "CQRS"],
    description:
      "Production cloud topology with CDN WAF, API Gateway, domain microservices, Kafka event bus, Redis cache, Postgres primary/replica, and dead-letter queue.",
    buildElements: () => {
      const fEdge = zoneFrame(20, 40, 210, 380, "Edge & Clients");
      const fSvc = zoneFrame(280, 40, 220, 380, "Core Domain Services");
      const fData = zoneFrame(560, 40, 390, 380, "Streaming & Data Tier");
      const fAsync = zoneFrame(20, 450, 480, 125, "Async Fanout & Reliability");

      const [web, tWeb] = boxWithLabel(45, 92, 160, 62, "Web / Mobile\nNext.js + iOS", "#F4F4F5");
      const [cdn, tCdn] = boxWithLabel(45, 198, 160, 62, "Cloudflare WAF\n& Edge CDN", "#FEF3C7");
      const [gw, tGw] = boxWithLabel(45, 306, 160, 64, "API Gateway\nRate Limit + JWT", "#EFF6FF");

      const [auth, tAuth] = boxWithLabel(305, 92, 170, 62, "Auth Service\nOAuth2 / RBAC", "#ECFDF5");
      const [orders, tOrders] = boxWithLabel(305, 198, 170, 64, "Order Service\nIdempotent API", "#FEF3C7");
      const [billing, tBilling] = boxWithLabel(305, 306, 170, 64, "Billing Worker\nStripe + Ledger", "#EFF6FF");

      const [notify, tNotify] = boxWithLabel(45, 492, 195, 62, "Notification Worker\nEmail + Push", "#F4F4F5");
      const [dlq, tDlq] = boxWithLabel(280, 492, 195, 62, "Dead-Letter Queue\nRetry Monitor", "#FEF2F2");

      const [kafka, tKafka] = boxWithLabel(585, 92, 165, 64, "Kafka Event Bus\norder.created", "#FEF3C7");
      const [redis, tRedis] = boxWithLabel(585, 198, 165, 62, "Redis Cluster\nHot Cache + Locks", "#FEF2F2");
      const [pgMain, tPgMain] = boxWithLabel(585, 304, 165, 68, "Postgres Primary\nACID Writes", "#EFF6FF", "ellipse");
      const [pgRep, tPgRep] = boxWithLabel(790, 304, 140, 68, "Read Replica\nAnalytics", "#ECFDF5", "ellipse");

      const contract = codeCard(
        560,
        450,
        390,
        125,
        `type OrderCreatedEvent = {\n  eventId: string;\n  orderId: string;\n  amountCents: number;\n  idempotencyKey: string;\n};`,
        "ts",
      );

      return [
        fEdge,
        fSvc,
        fData,
        fAsync,
        web,
        tWeb,
        cdn,
        tCdn,
        gw,
        tGw,
        auth,
        tAuth,
        orders,
        tOrders,
        billing,
        tBilling,
        notify,
        tNotify,
        dlq,
        tDlq,
        kafka,
        tKafka,
        redis,
        tRedis,
        pgMain,
        tPgMain,
        pgRep,
        tPgRep,
        contract,
        verticalArrow(web, cdn, "HTTPS"),
        verticalArrow(cdn, gw, "TLS"),
        connectArrow(gw, auth, "Verify", "#059669"),
        connectArrow(gw, orders, "gRPC", "#EB9B16"),
        connectArrow(gw, billing, "Webhook", "#2563EB", "straight"),
        connectArrow(orders, kafka, "Publish", "#EB9B16"),
        connectArrow(orders, redis, "Cache", "#E11D48", "straight"),
        connectArrow(billing, pgMain, "Ledger TX", "#2563EB", "straight"),
        connectArrow(pgMain, pgRep, "WAL Sync", "#059669", "straight"),
        verticalArrow(billing, dlq, "On Fail", "#E11D48"),
        connectArrow(notify, dlq, "Retry", "#52525B", "straight"),
      ];
    },
  },
  {
    id: "tpl-ai-rag-agent",
    title: "Production AI RAG & Tool-Calling Agent",
    category: "Architecture",
    complexity: "Enterprise",
    tags: ["RAG", "Vector DB", "Guardrails", "Eval"],
    description:
      "End-to-end LLM engineering blueprint covering document ingestion, hybrid BM25 + vector retrieval, cross-encoder reranking, tool-calling agent loop, and safety guardrails.",
    buildElements: () => {
      const fIngest = zoneFrame(20, 40, 260, 380, "Offline Ingestion Pipeline");
      const fRetrieve = zoneFrame(320, 40, 340, 380, "Hybrid Retrieval & Ranking");
      const fAgent = zoneFrame(700, 40, 350, 380, "Agent Runtime & Guardrails");

      const [docs, tDocs] = boxWithLabel(45, 92, 210, 58, "Docs / PDFs / Notion\nWebhook Sync", "#F4F4F5");
      const [chunk, tChunk] = boxWithLabel(45, 190, 210, 60, "Semantic Chunker\n512 tokens + overlap", "#FEF3C7");
      const [embed, tEmbed] = boxWithLabel(45, 296, 210, 62, "Embedding Model\n1536-dim Vectors", "#EFF6FF");

      const [query, tQuery] = boxWithLabel(345, 90, 145, 58, "User Query\nRewrite", "#ECFDF5");
      const [vecDb, tVecDb] = boxWithLabel(345, 192, 145, 62, "Vector Store\nHNSW Index", "#EFF6FF", "ellipse");
      const [bm25, tBm25] = boxWithLabel(345, 296, 145, 62, "BM25 Lexical\nExact Match", "#F4F4F5");
      const [rerank, tRerank] = boxWithLabel(518, 224, 122, 74, "Cross-Encoder\nTop-K Rerank", "#FEF3C7");

      const [guardIn, tGuardIn] = boxWithLabel(725, 90, 145, 58, "Input Guard\nPII + Injection", "#FEF2F2");
      const [llm, tLlm] = boxWithLabel(725, 192, 145, 70, "LLM Orchestrator\nMulti-Provider", "#FEF3C7");
      const [tools, tTools] = boxWithLabel(900, 192, 130, 70, "Tool Sandbox\nSQL / Search", "#ECFDF5");
      const [evals, tEvals] = boxWithLabel(725, 304, 305, 62, "Groundedness Eval + Citations Stream", "#EFF6FF");

      const cfg = codeCard(
        320,
        450,
        400,
        125,
        `const context = await rerank({\n  dense: await vectorDb.query(q, 24),\n  sparse: await bm25.search(q, 24),\n  topK: 6,\n});`,
        "ts",
      );

      return [
        fIngest,
        fRetrieve,
        fAgent,
        docs,
        tDocs,
        chunk,
        tChunk,
        embed,
        tEmbed,
        query,
        tQuery,
        vecDb,
        tVecDb,
        bm25,
        tBm25,
        rerank,
        tRerank,
        guardIn,
        tGuardIn,
        llm,
        tLlm,
        tools,
        tTools,
        evals,
        tEvals,
        cfg,
        verticalArrow(docs, chunk, "Parse"),
        verticalArrow(chunk, embed, "Batch"),
        connectArrow(embed, vecDb, "Upsert", "#2563EB"),
        verticalArrow(query, vecDb, "Cosine"),
        connectArrow(vecDb, rerank, "Dense", "#EB9B16"),
        connectArrow(bm25, rerank, "Sparse", "#52525B"),
        connectArrow(query, guardIn, "Screen", "#E11D48"),
        verticalArrow(guardIn, llm, "Safe"),
        connectArrow(rerank, llm, "Top-6", "#EB9B16"),
        connectArrow(llm, tools, "JSON Call", "#059669", "straight"),
        verticalArrow(llm, evals, "Trace"),
      ];
    },
  },
  {
    id: "tpl-realtime-webrtc",
    title: "Real-Time Multiplayer & WebRTC Huddle",
    category: "Architecture",
    complexity: "Enterprise",
    tags: ["Cloudflare DO", "WebSockets", "WebRTC", "STUN"],
    description:
      "Arcdraw's own edge collaboration blueprint: Durable Object WebSocket hibernation, version-vector scene reconciliation, persistent room chat, and P2P WebRTC audio mesh.",
    buildElements: () => {
      const fPeers = zoneFrame(20, 40, 230, 380, "Browser Clients");
      const fEdge = zoneFrame(290, 40, 400, 380, "Cloudflare Edge (Free Tier)");
      const fPersist = zoneFrame(730, 40, 280, 380, "Storage & Signaling");

      const [host, tHost] = boxWithLabel(45, 95, 180, 70, "Host Canvas\nEdit + Lock + Voice", "#FEF3C7");
      const [guest, tGuest] = boxWithLabel(45, 290, 180, 70, "Guest Viewer/Editor\nLive Sync + Audio", "#ECFDF5");
      const [p2p, tP2p] = boxWithLabel(45, 195, 180, 62, "Encrypted P2P Opus\nWebRTC Audio Mesh", "#EFF6FF");

      const [worker, tWorker] = boxWithLabel(315, 190, 160, 74, "Hono Edge API\nJWT + Share Verify", "#FEF3C7");
      const [doRoom, tDoRoom] = boxWithLabel(510, 95, 160, 76, "BoardRoom DO\nWS Hibernation", "#ECFDF5");
      const [sqlDo, tSqlDo] = boxWithLabel(510, 200, 160, 66, "DO SQLite\nElements + Chat", "#F4F4F5");
      const [policy, tPolicy] = boxWithLabel(510, 300, 160, 66, "Host Policy Gate\nLock / Roles / Kick", "#FEF2F2");

      const [stun, tStun] = boxWithLabel(755, 95, 230, 64, "Cloudflare STUN\nstun.cloudflare.com:3478", "#EFF6FF");
      const [d1, tD1] = boxWithLabel(755, 198, 230, 68, "Cloudflare D1\n5s Alarm Snapshots", "#ECFDF5", "ellipse");
      const [kv, tKv] = boxWithLabel(755, 304, 230, 64, "Workers KV\nShare Cache + Revoke", "#FEF2F2");

      return [
        fPeers,
        fEdge,
        fPersist,
        host,
        tHost,
        guest,
        tGuest,
        p2p,
        tP2p,
        worker,
        tWorker,
        doRoom,
        tDoRoom,
        sqlDo,
        tSqlDo,
        policy,
        tPolicy,
        stun,
        tStun,
        d1,
        tD1,
        kv,
        tKv,
        verticalArrow(host, p2p, "Opus"),
        verticalArrow(p2p, guest, "SRTP"),
        connectArrow(host, worker, "WSS", "#EB9B16"),
        connectArrow(guest, worker, "Token WSS", "#059669"),
        connectArrow(worker, doRoom, "Upgrade", "#EB9B16"),
        verticalArrow(doRoom, sqlDo, "Upsert"),
        verticalArrow(sqlDo, policy, "Enforce"),
        connectArrow(doRoom, stun, "SDP / ICE", "#2563EB"),
        connectArrow(sqlDo, d1, "Alarm Flush", "#059669"),
        connectArrow(worker, kv, "Cache Hit", "#E11D48"),
      ];
    },
  },
  {
    id: "tpl-oauth-pkce-jwt",
    title: "Zero-Trust OAuth 2.0 + PKCE + Edge JWT",
    category: "Architecture",
    complexity: "Advanced",
    tags: ["OAuth2", "PKCE", "HS256", "Security"],
    description:
      "Complete authentication security sequence covering PKCE code challenge, OAuth provider exchange, 30-day HttpOnly JWT minting, refresh rotation, and KV JTI blocklist.",
    buildElements: () => {
      const fClient = zoneFrame(20, 40, 210, 350, "Client");
      const fAuth = zoneFrame(270, 40, 440, 350, "Edge Auth Pipeline");
      const fStore = zoneFrame(750, 40, 240, 350, "Trust & Revocation");

      const [login, tLogin] = boxWithLabel(45, 92, 160, 62, "Login UI\nEmail / OAuth", "#ECFDF5", "ellipse");
      const [pkce, tPkce] = boxWithLabel(45, 224, 160, 68, "PKCE Challenge\nSHA-256 Verifier", "#F4F4F5");

      const [idp, tIdp] = boxWithLabel(295, 90, 175, 64, "Google / GitHub\nOAuth Callback", "#EFF6FF");
      const [verify, tVerify] = boxWithLabel(295, 200, 175, 118, "Signature &\nPKCE Valid?", "#FEF3C7", "diamond");
      const [mint, tMint] = boxWithLabel(515, 90, 170, 66, "Sign 30-Day JWT\nHttpOnly Cookie", "#ECFDF5");
      const [reject, tReject] = boxWithLabel(515, 250, 170, 66, "401 Unauthorized\nAudit Event", "#FEF2F2");

      const [kvRevoke, tKvRevoke] = boxWithLabel(775, 92, 190, 66, "KV Revocation\nrevoked:{jti}", "#FEF2F2");
      const [usersDb, tUsersDb] = boxWithLabel(775, 200, 190, 68, "Users + Workspaces\nD1 RBAC Check", "#EFF6FF", "ellipse");
      const [studio, tStudio] = boxWithLabel(775, 302, 190, 62, "Authorized API\n& Live Rooms", "#ECFDF5");

      return [
        fClient,
        fAuth,
        fStore,
        login,
        tLogin,
        pkce,
        tPkce,
        idp,
        tIdp,
        verify,
        tVerify,
        mint,
        tMint,
        reject,
        tReject,
        kvRevoke,
        tKvRevoke,
        usersDb,
        tUsersDb,
        studio,
        tStudio,
        verticalArrow(login, pkce, "Generate"),
        connectArrow(login, idp, "Redirect", "#2563EB"),
        verticalArrow(idp, verify, "Auth Code"),
        connectArrow(pkce, verify, "Verifier", "#52525B"),
        connectArrow(verify, mint, "Valid", "#059669"),
        connectArrow(verify, reject, "Invalid", "#E11D48"),
        connectArrow(mint, kvRevoke, "Check JTI", "#EB9B16"),
        verticalArrow(kvRevoke, usersDb, "Active"),
        verticalArrow(usersDb, studio, "Grant"),
      ];
    },
  },
  {
    id: "tpl-multi-tenant-erd",
    title: "Multi-Tenant SaaS Database ERD + SQL",
    category: "Engineering",
    complexity: "Enterprise",
    tags: ["SQL", "ERD", "RBAC", "Billing"],
    description:
      "Normalized multi-tenant relational schema with organizations, memberships, boards, snapshots, comments, subscriptions, and ready-to-run DDL SQL.",
    buildElements: () => {
      const fIdentity = zoneFrame(20, 40, 440, 355, "Identity & Tenant RBAC");
      const fWorkspace = zoneFrame(500, 40, 480, 355, "Collaborative Content & Billing");

      const [users, tUsers] = boxWithLabel(45, 86, 175, 96, "users\nPK id\nUK email\nname, avatar_color", "#FEF3C7");
      const [orgs, tOrgs] = boxWithLabel(260, 86, 175, 96, "workspaces\nPK id\nUK slug\nFK owner_id", "#EFF6FF");
      const [members, tMembers] = boxWithLabel(45, 240, 175, 102, "workspace_members\nFK workspace_id\nFK user_id\nrole (admin|member)", "#F4F4F5");
      const [audit, tAudit] = boxWithLabel(260, 240, 175, 102, "audit_logs\nPK id\nFK workspace_id\naction, actor_id", "#FEF2F2");

      const [boards, tBoards] = boxWithLabel(525, 86, 195, 102, "boards\nPK id\nFK workspace_id\naccess_level, share_token", "#ECFDF5");
      const [snaps, tSnaps] = boxWithLabel(760, 86, 195, 102, "board_snapshots\nPK id\nFK board_id\nversion, scene_json", "#EFF6FF");
      const [comments, tComments] = boxWithLabel(525, 240, 195, 102, "board_comments\nPK id\nFK board_id, author_id\nx, y, resolved", "#FEF3C7");
      const [subs, tSubs] = boxWithLabel(760, 240, 195, 102, "subscriptions\nPK id\nFK workspace_id\nplan, seats, status", "#F4F4F5");

      const ddl = codeCard(
        20,
        425,
        520,
        135,
        `CREATE TABLE boards (\n  id TEXT PRIMARY KEY,\n  workspace_id TEXT NOT NULL REFERENCES workspaces(id),\n  access_level TEXT DEFAULT 'private',\n  share_token TEXT UNIQUE\n);`,
        "sql",
      );

      return [
        fIdentity,
        fWorkspace,
        users,
        tUsers,
        orgs,
        tOrgs,
        members,
        tMembers,
        audit,
        tAudit,
        boards,
        tBoards,
        snaps,
        tSnaps,
        comments,
        tComments,
        subs,
        tSubs,
        ddl,
        connectArrow(users, orgs, "owns 1:N", "#EB9B16"),
        verticalArrow(users, members, "1:N"),
        verticalArrow(orgs, audit, "events"),
        connectArrow(orgs, boards, "1:N", "#059669"),
        connectArrow(boards, snaps, "versions 1:N", "#2563EB"),
        verticalArrow(boards, comments, "threads 1:N"),
        connectArrow(orgs, subs, "1:1 billing", "#52525B"),
      ];
    },
  },
  {
    id: "tpl-payment-state-machine",
    title: "Checkout & Idempotent Webhook State Machine",
    category: "Engineering",
    complexity: "Enterprise",
    tags: ["Stripe", "Payments", "State Machine", "Idempotency"],
    description:
      "Fault-tolerant payment lifecycle with idempotency keys, 3DS authentication challenge, webhook signature validation, fulfillment queue, and refund/dispute handling.",
    buildElements: () => {
      const fClient = zoneFrame(20, 40, 260, 380, "Checkout Flow");
      const fProc = zoneFrame(320, 40, 400, 380, "Payment State Transitions");
      const fFulfill = zoneFrame(760, 40, 260, 380, "Ledger & Fulfillment");

      const [cart, tCart] = boxWithLabel(45, 92, 210, 62, "Cart Confirmed\nGenerate Idempotency Key", "#F4F4F5");
      const [intent, tIntent] = boxWithLabel(45, 200, 210, 64, "POST /payment_intents\nAmount + Currency", "#FEF3C7");
      const [tds, tTds] = boxWithLabel(45, 310, 210, 64, "3D Secure Challenge\nBank SCA Step", "#EFF6FF");

      const [pending, tPending] = boxWithLabel(345, 92, 165, 62, "STATE: pending\nAwaiting Webhook", "#FEF3C7");
      const [sigCheck, tSigCheck] = boxWithLabel(345, 196, 165, 108, "HMAC Sig &\nEvent New?", "#EFF6FF", "diamond");
      const [captured, tCaptured] = boxWithLabel(545, 92, 155, 64, "STATE: captured\nFunds Settled", "#ECFDF5");
      const [failed, tFailed] = boxWithLabel(545, 218, 155, 62, "STATE: failed\nRelease Hold", "#FEF2F2");
      const [refunded, tRefunded] = boxWithLabel(545, 318, 155, 62, "STATE: refunded\nCredit Note", "#F4F4F5");

      const [ledger, tLedger] = boxWithLabel(785, 92, 210, 66, "Double-Entry Ledger\nImmutable Journal", "#ECFDF5");
      const [entitle, tEntitle] = boxWithLabel(785, 202, 210, 66, "Provision License\nEmit Receipt Email", "#FEF3C7");
      const [dispute, tDispute] = boxWithLabel(785, 314, 210, 64, "Dispute Alert\nFreeze & Notify Ops", "#FEF2F2");

      return [
        fClient,
        fProc,
        fFulfill,
        cart,
        tCart,
        intent,
        tIntent,
        tds,
        tTds,
        pending,
        tPending,
        sigCheck,
        tSigCheck,
        captured,
        tCaptured,
        failed,
        tFailed,
        refunded,
        tRefunded,
        ledger,
        tLedger,
        entitle,
        tEntitle,
        dispute,
        tDispute,
        verticalArrow(cart, intent, "UUID Key"),
        verticalArrow(intent, tds, "requires_action"),
        connectArrow(intent, pending, "Create", "#EB9B16"),
        verticalArrow(pending, sigCheck, "Webhook"),
        connectArrow(sigCheck, captured, "succeeded", "#059669"),
        connectArrow(sigCheck, failed, "declined", "#E11D48"),
        verticalArrow(captured, refunded, "refund.created"),
        connectArrow(captured, ledger, "Commit TX", "#059669"),
        verticalArrow(ledger, entitle, "Unlock"),
        connectArrow(refunded, dispute, "chargeback", "#E11D48"),
      ];
    },
  },
  {
    id: "tpl-cicd-canary",
    title: "CI/CD & Zero-Downtime Canary Rollout",
    category: "Engineering",
    complexity: "Advanced",
    tags: ["GitHub Actions", "Canary", "Observability", "Rollback"],
    description:
      "Automated release engineering workflow from pull request through parallel typecheck/tests, preview deploy, staged 10%→50%→100% canary traffic shifting, and instant error-budget rollback.",
    buildElements: () => {
      const fCi = zoneFrame(20, 40, 310, 360, "Continuous Integration");
      const fStage = zoneFrame(370, 40, 290, 360, "Preview & Verification");
      const fProd = zoneFrame(700, 40, 330, 360, "Progressive Canary Delivery");

      const [pr, tPr] = boxWithLabel(45, 92, 260, 58, "Pull Request Opened\nConventional Commit", "#F4F4F5");
      const [lint, tLint] = boxWithLabel(45, 188, 120, 62, "Typecheck\n+ ESLint", "#FEF3C7");
      const [unit, tUnit] = boxWithLabel(185, 188, 120, 62, "Vitest\nUnit Suite", "#ECFDF5");
      const [bundle, tBundle] = boxWithLabel(45, 290, 260, 62, "Build Static Export + Worker\nBundle Budget < 3 MiB", "#EFF6FF");

      const [preview, tPreview] = boxWithLabel(395, 92, 240, 64, "Ephemeral Preview URL\nPR Comment Bot", "#EFF6FF");
      const [e2e, tE2e] = boxWithLabel(395, 194, 240, 64, "Playwright Smoke E2E\nAuth + Canvas + WS", "#FEF3C7");
      const [gate, tGate] = boxWithLabel(435, 290, 160, 86, "All Checks\nGreen?", "#ECFDF5", "diamond");

      const [c10, tC10] = boxWithLabel(725, 92, 130, 62, "Canary 10%\nEdge Traffic", "#FEF3C7");
      const [c100, tC100] = boxWithLabel(885, 92, 125, 62, "Global 100%\nProduction", "#ECFDF5");
      const [slo, tSlo] = boxWithLabel(725, 198, 285, 64, "SLO Monitor: p95 Latency & 5xx Rate", "#EFF6FF");
      const [rollback, tRollback] = boxWithLabel(725, 304, 285, 62, "Auto-Rollback to Previous Worker Version", "#FEF2F2");

      return [
        fCi,
        fStage,
        fProd,
        pr,
        tPr,
        lint,
        tLint,
        unit,
        tUnit,
        bundle,
        tBundle,
        preview,
        tPreview,
        e2e,
        tE2e,
        gate,
        tGate,
        c10,
        tC10,
        c100,
        tC100,
        slo,
        tSlo,
        rollback,
        tRollback,
        verticalArrow(pr, lint, "Parallel"),
        verticalArrow(pr, unit, "Parallel"),
        verticalArrow(lint, bundle, "Pass"),
        verticalArrow(unit, bundle, "Pass"),
        connectArrow(bundle, preview, "Deploy", "#2563EB"),
        verticalArrow(preview, e2e, "Run E2E"),
        verticalArrow(e2e, gate, "Report"),
        connectArrow(gate, c10, "Merge", "#059669"),
        connectArrow(c10, c100, "Healthy", "#059669", "straight"),
        verticalArrow(c10, slo, "Watch 15m"),
        verticalArrow(slo, rollback, "Error > 0.5%", "#E11D48"),
      ];
    },
  },
  {
    id: "tpl-saas-wireframe-kit",
    title: "Full-Stack SaaS Dashboard Wireframe Kit",
    category: "Design",
    complexity: "Advanced",
    tags: ["Wireframe", "UI Kit", "To-Code Ready", "SaaS"],
    description:
      "Complete low-fi SaaS application shell with collapsible navigation rail, KPI metric row, filter toolbar, interactive table rows, and detail drawer — ready for Wireframe-to-Code.",
    buildElements: () => {
      const shell = zoneFrame(30, 30, 920, 560, "SaaS Analytics Dashboard — Desktop 1440px");
      const [nav, tNav] = boxWithLabel(50, 74, 170, 492, "Navigation\n\n• Overview\n• Boards\n• Activity\n• Billing\n• Settings", "#F4F4F5");
      const [topbar, tTopbar] = boxWithLabel(240, 74, 690, 54, "Workspace Header   [ Search Cmd+K ]   [ + New Board ]   (Avatar)", "#FFFFFF");

      const [kpi1, tKpi1] = boxWithLabel(240, 148, 216, 86, "Active Rooms\n1,284  (+18%)", "#FEF3C7");
      const [kpi2, tKpi2] = boxWithLabel(476, 148, 216, 86, "Avg Sync Latency\n28 ms  (Edge)", "#ECFDF5");
      const [kpi3, tKpi3] = boxWithLabel(712, 148, 218, 86, "Voice Minutes\n42.6k  (+31%)", "#EFF6FF");

      const [chart, tChart] = boxWithLabel(240, 254, 452, 146, "Real-Time Collaboration Throughput\n[ 7d ] [ 30d ] [ 90d ]", "#FFFFFF");
      const [feed, tFeed] = boxWithLabel(712, 254, 218, 146, "Live Room Feed\n• Aria locked Q4\n• Dev joined Voice\n• Noor pinned API", "#F8FAFC");

      const [tableHdr, tTableHdr] = boxWithLabel(240, 420, 690, 40, "Board Name            | Role      | Peers  | Updated     | Actions", "#F4F4F5");
      const [row1, tRow1] = boxWithLabel(240, 468, 690, 44, "Edge Gateway Spec     | Host      | 4 live | 2m ago      | Share · Open", "#FFFFFF");
      const [row2, tRow2] = boxWithLabel(240, 520, 690, 44, "Q4 Checkout Flows     | Editor    | 2 live | 18m ago     | Share · Open", "#FFFFFF");

      const note = stickyNote(
        980,
        74,
        200,
        130,
        "Tip: Select this entire frame and open Arcdraw AI → 'To Code' to generate React + Tailwind TSX!",
        "#FEF3C7",
        ["u1", "u2"],
      );

      return [
        shell,
        nav,
        tNav,
        topbar,
        tTopbar,
        kpi1,
        tKpi1,
        kpi2,
        tKpi2,
        kpi3,
        tKpi3,
        chart,
        tChart,
        feed,
        tFeed,
        tableHdr,
        tTableHdr,
        row1,
        tRow1,
        row2,
        tRow2,
        note,
      ];
    },
  },
  {
    id: "tpl-design-system-tokens",
    title: "Design System Tokens & Component Spec",
    category: "Design",
    complexity: "Advanced",
    tags: ["Design Tokens", "CSS Vars", "Primitives", "UI"],
    description:
      "Three-tier token architecture mapping raw palette primitives to semantic surface/accent variables and interactive component states.",
    buildElements: () => {
      const fPrim = zoneFrame(20, 40, 250, 380, "1. Primitive Tokens");
      const fSem = zoneFrame(320, 40, 290, 380, "2. Semantic Roles");
      const fComp = zoneFrame(660, 40, 340, 380, "3. Component Surfaces");

      const [pIvory, tPIvory] = boxWithLabel(45, 92, 200, 58, "stone-50 · #F8F7F4\nstone-950 · #0E0F12", "#F8F7F4");
      const [pAmber, tPAmber] = boxWithLabel(45, 188, 200, 58, "amber-500 · #EB9B16\namber-600 · #D97706", "#FEF3C7");
      const [pTeal, tPTeal] = boxWithLabel(45, 286, 200, 58, "teal-600 · #0D9488\nemerald-500 · #10B981", "#ECFDF5");

      const [sBg, tSBg] = boxWithLabel(345, 92, 240, 58, "--bg-canvas / --bg-surface\nLight & Dark Polarity", "#FFFFFF");
      const [sAcc, tSAcc] = boxWithLabel(345, 188, 240, 58, "--accent / --bg-active-tool\nFocus Rings & CTAs", "#FEF3C7");
      const [sLive, tSLive] = boxWithLabel(345, 286, 240, 58, "--status-live / --voice-ring\nPresence & Voice State", "#ECFDF5");

      const [cBtn, tCBtn] = boxWithLabel(685, 92, 290, 62, "Primary & Ghost Buttons\nHeight: 32px / 36px · Radius: 8px", "#FFFFFF");
      const [cDock, tCDock] = boxWithLabel(685, 190, 290, 62, "Floating Canvas Islands\n1px Border · Backdrop Blur", "#F4F4F5");
      const [cBadge, tCBadge] = boxWithLabel(685, 288, 290, 62, "Voice Huddle & Role Pills\nSpeaking Pulse + High Contrast", "#ECFDF5");

      const cssCard = codeCard(
        20,
        448,
        460,
        125,
        `:root {\n  --bg-canvas: #F8F7F4;\n  --accent: #EB9B16;\n  --shadow-island: 0 8px 28px -8px rgba(9,9,11,0.12);\n}`,
        "ts",
      );

      return [
        fPrim,
        fSem,
        fComp,
        pIvory,
        tPIvory,
        pAmber,
        tPAmber,
        pTeal,
        tPTeal,
        sBg,
        tSBg,
        sAcc,
        tSAcc,
        sLive,
        tSLive,
        cBtn,
        tCBtn,
        cDock,
        tCDock,
        cBadge,
        tCBadge,
        cssCard,
        connectArrow(pIvory, sBg, "maps", "#52525B", "straight"),
        connectArrow(pAmber, sAcc, "maps", "#EB9B16", "straight"),
        connectArrow(pTeal, sLive, "maps", "#0D9488", "straight"),
        connectArrow(sBg, cDock, "surface", "#52525B"),
        connectArrow(sAcc, cBtn, "action", "#EB9B16"),
        connectArrow(sLive, cBadge, "presence", "#0D9488"),
      ];
    },
  },
  {
    id: "tpl-okr-sprint-board",
    title: "Quarterly OKR & Engineering Sprint Board",
    category: "Product",
    complexity: "Advanced",
    tags: ["OKR", "Roadmap", "Swimlanes", "Voting"],
    description:
      "Multi-horizon execution board pairing top-level quarterly objectives with color-coded engineering workstreams, dependency arrows, and dot-voted priorities.",
    buildElements: () => {
      const fObj = zoneFrame(20, 20, 960, 110, "Quarterly Objective: Ship Sub-50ms Collaborative Studio");
      const [kr1, tKr1] = boxWithLabel(45, 58, 280, 54, "KR1: Real-time sync p95 < 50ms", "#ECFDF5");
      const [kr2, tKr2] = boxWithLabel(360, 58, 280, 54, "KR2: Zero-friction Voice Huddle", "#FEF3C7");
      const [kr3, tKr3] = boxWithLabel(675, 58, 280, 54, "KR3: 12 Pro Blueprint Templates", "#EFF6FF");

      const fNow = zoneFrame(20, 160, 300, 355, "In Progress (Sprint 14)");
      const fNext = zoneFrame(350, 160, 300, 355, "Up Next (Sprint 15)");
      const fShipped = zoneFrame(680, 160, 300, 355, "Shipped & Verified");

      const s1 = stickyNote(42, 204, 256, 86, "WebRTC P2P Audio Mesh\n+ Cloudflare STUN signaling", "#FEF3C7", ["u1", "u2", "u3"]);
      const s2 = stickyNote(42, 308, 256, 86, "Host Lock/Unlock Canvas\n+ Viewer↔Editor live switch", "#EFF6FF", ["u1", "u2"]);
      const s3 = stickyNote(42, 412, 256, 86, "Room Chat @Node Jump\n+ DO SQLite persistence", "#ECFDF5", ["u1"]);

      const s4 = stickyNote(372, 204, 256, 86, "Keyboard Push-to-Talk\n+ Audio device switcher", "#F4F4F5", ["u1", "u2"]);
      const s5 = stickyNote(372, 308, 256, 86, "12 Complex Architecture\nBlueprints + Zoom Preview", "#FEF3C7", ["u1", "u2", "u3", "u4"]);
      const s6 = stickyNote(372, 412, 256, 86, "Interactive Landing\nMicro-Demo Bento Grid", "#EFF6FF", ["u1"]);

      const s7 = stickyNote(702, 204, 256, 86, "Dual-Layer RoughJS +\nCAD Canvas2D Engine", "#ECFDF5", ["u1", "u2"]);
      const s8 = stickyNote(702, 308, 256, 86, "Multi-Provider Arcdraw AI\n(OpenAI/Claude/Gemini)", "#ECFDF5", ["u1"]);
      const s9 = stickyNote(702, 412, 256, 86, "Live SVG Export Preview\n+ 30-day JWT Auth", "#ECFDF5");

      return [
        fObj,
        kr1,
        tKr1,
        kr2,
        tKr2,
        kr3,
        tKr3,
        fNow,
        fNext,
        fShipped,
        s1,
        s2,
        s3,
        s4,
        s5,
        s6,
        s7,
        s8,
        s9,
        connectArrow(s1, s4, "unlocks", "#EB9B16"),
        connectArrow(s2, s5, "feeds", "#2563EB"),
      ];
    },
  },
  {
    id: "tpl-incident-postmortem",
    title: "Incident Post-Mortem & 5-Whys Root Cause",
    category: "Product",
    complexity: "Standard",
    tags: ["SRE", "Post-Mortem", "5 Whys", "Timeline"],
    description:
      "Blameless engineering incident review canvas combining timeline milestones, causal 5-Whys tree, and concrete owner-assigned remediation stickies.",
    buildElements: () => {
      const fTime = zoneFrame(20, 30, 960, 145, "Incident Timeline (UTC)");
      const fWhy = zoneFrame(20, 205, 620, 330, "5-Whys Causal Analysis");
      const fAct = zoneFrame(670, 205, 310, 330, "Remediation Action Items");

      const [t1, l1] = boxWithLabel(45, 76, 195, 74, "14:02 — Alert Fired\n5xx Spike on Share API", "#FEF2F2");
      const [t2, l2] = boxWithLabel(285, 76, 195, 74, "14:09 — Triage\nStale KV Entry Found", "#FEF3C7");
      const [t3, l3] = boxWithLabel(525, 76, 195, 74, "14:16 — Mitigated\nKV Purge + DO Push", "#EFF6FF");
      const [t4, l4] = boxWithLabel(765, 76, 190, 74, "14:24 — Resolved\nError Rate 0.00%", "#ECFDF5");

      const [w1, wl1] = boxWithLabel(45, 250, 240, 62, "Symptom: Revoked share link\nkept editing for 5 min", "#FEF2F2");
      const [w2, wl2] = boxWithLabel(360, 250, 250, 62, "Why 1: Share endpoint did not\npush revoke event to DO", "#FEF3C7");
      const [w3, wl3] = boxWithLabel(45, 356, 240, 64, "Why 2: DO checked token only\nduring initial WS handshake", "#EFF6FF");
      const [w4, wl4] = boxWithLabel(360, 356, 250, 64, "Root Cause: Missing internal\nshare-policy webhook to DO", "#ECFDF5");

      const a1 = stickyNote(695, 248, 260, 82, "P0: Add /internal/share-policy\nDO push on permission change", "#FEF3C7", ["u1", "u2"]);
      const a2 = stickyNote(695, 344, 260, 82, "P1: Add 2-tab E2E test for\nlive revoke & lock enforcement", "#ECFDF5", ["u1"]);
      const a3 = stickyNote(695, 440, 260, 76, "P2: Emit structured audit log\non every role transition", "#EFF6FF");

      return [
        fTime,
        fWhy,
        fAct,
        t1,
        l1,
        t2,
        l2,
        t3,
        l3,
        t4,
        l4,
        w1,
        wl1,
        w2,
        wl2,
        w3,
        wl3,
        w4,
        wl4,
        a1,
        a2,
        a3,
        connectArrow(t1, t2, "+7m", "#E11D48", "straight"),
        connectArrow(t2, t3, "+7m", "#EB9B16", "straight"),
        connectArrow(t3, t4, "+8m", "#059669", "straight"),
        connectArrow(w1, w2, "Why?", "#52525B", "straight"),
        verticalArrow(w1, w3, "Deepen"),
        connectArrow(w3, w4, "Root", "#059669", "straight"),
      ];
    },
  },
  {
    id: "tpl-product-strategy-mindmap",
    title: "Deep Multi-Branch Product Strategy Mindmap",
    category: "Brainstorm",
    complexity: "Advanced",
    tags: ["Mindmap", "Strategy", "Growth", "Architecture"],
    description:
      "Rich 21-node auto-laid-out strategic mindmap covering Product Differentiation, Real-Time Engine, Distribution, and Monetization — click any node's '+' handle to expand further.",
    buildElements: () => {
      const root = createElement("mindmap-node", {
        x: 60,
        y: 300,
        width: 190,
        height: 52,
        text: "Arcdraw v7 Studio",
      }) as MindmapNodeElement;
      root.rootId = root.id;
      root.backgroundColor = "#EB9B16";
      root.strokeColor = "#B45309";

      const branchDefs: Array<{ title: string; bg: string; stroke: string; leaves: string[] }> = [
        {
          title: "Live Collaboration",
          bg: "#ECFDF5",
          stroke: "#059669",
          leaves: ["WebRTC Voice Huddle", "Persistent Room Chat", "Host Lock & Roles", "@Node Spatial Jump"],
        },
        {
          title: "Canvas Engine",
          bg: "#FEF3C7",
          stroke: "#D97706",
          leaves: ["Dual RoughJS + CAD", "4-Side Smart Arrows", "Syntax Code Nodes", "Live SVG/PNG Export"],
        },
        {
          title: "Pro Templates",
          bg: "#EFF6FF",
          stroke: "#2563EB",
          leaves: ["Cloud Microservices", "AI RAG Pipelines", "Multi-Tenant ERDs", "SaaS Wireframe Kits"],
        },
        {
          title: "Edge Infrastructure",
          bg: "#FEF2F2",
          stroke: "#E11D48",
          leaves: ["Cloudflare DO SQLite", "WS Hibernation API", "30-Day Edge JWT", "Offline IndexedDB"],
        },
      ];

      const nodes: MindmapNodeElement[] = [root];
      for (const b of branchDefs) {
        const parent = createElement("mindmap-node", {
          x: 310,
          y: 120,
          width: 175,
          height: 44,
          text: b.title,
        }) as MindmapNodeElement;
        parent.parentId = root.id;
        parent.rootId = root.id;
        parent.backgroundColor = b.bg;
        parent.strokeColor = b.stroke;
        nodes.push(parent);

        for (const leaf of b.leaves) {
          const child = createElement("mindmap-node", {
            x: 540,
            y: 120,
            width: 185,
            height: 38,
            text: leaf,
          }) as MindmapNodeElement;
          child.parentId = parent.id;
          child.rootId = root.id;
          child.backgroundColor = "#FFFFFF";
          child.strokeColor = b.stroke;
          nodes.push(child);
        }
      }

      return layoutMindmapTree(nodes, root.id);
    },
  },
];
