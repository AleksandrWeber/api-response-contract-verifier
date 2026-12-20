/**
 * Test-only transport seam.
 *
 * Loaded with `node --import` before the verifier. It replaces `node:dns` and
 * `node:https` inside the test process only. The production CLI does not load
 * this file. Production URL, DNS, TLS, redirect, timeout, and size policies
 * still run inside scripts/verify-contract.mjs.
 */
import { EventEmitter } from "node:events";
import { mock } from "node:test";

const PUBLIC_ADDRESS = { address: "8.8.8.8", family: 4 };

function rawHeadersFromMap(headers) {
  const raw = [];
  for (const [name, value] of Object.entries(headers || {})) {
    if (Array.isArray(value)) {
      for (const item of value) raw.push(name, String(item));
    } else if (value !== undefined) {
      raw.push(name, String(value));
    }
  }
  return raw;
}

function defaultLookup(hostname) {
  if (hostname === "missing.example") {
    const error = new Error("getaddrinfo ENOTFOUND missing.example");
    error.code = "ENOTFOUND";
    return Promise.reject(error);
  }
  if (hostname === "private-dns.example") {
    return Promise.resolve([{ address: "127.0.0.1", family: 4 }]);
  }
  if (hostname === "hang-dns.example") {
    return new Promise(() => {});
  }
  return Promise.resolve([PUBLIC_ADDRESS]);
}

export const transport = {
  lookup: defaultLookup,
  scenario: "pass",
  status: 200,
  headers: { "content-type": "application/json" },
  rawHeaders: null,
  body: Buffer.from('{"id":1}'),
  complete: true,
  errorCode: null,
  requestCount: 0,
  dnsLookupCount: 0,
  lastOptions: null,
  lastPinned: null,
  lastPinnedSingle: null,
  pinnedLookupCalls: [],
  reset() {
    // Clears every mutable mock field used by the suite: DNS answers, counters,
    // captured pinned-lookup results, request options, and queued response data.
    this.lookup = defaultLookup;
    this.scenario = "pass";
    this.status = 200;
    this.headers = { "content-type": "application/json" };
    this.rawHeaders = null;
    this.body = Buffer.from('{"id":1}');
    this.complete = true;
    this.errorCode = null;
    this.requestCount = 0;
    this.dnsLookupCount = 0;
    this.lastOptions = null;
    this.lastPinned = null;
    this.lastPinnedSingle = null;
    this.pinnedLookupCalls = [];
  },
  invokePinnedLookup(hostname, options = {}) {
    return new Promise((resolve, reject) => {
      if (!this.lastOptions || typeof this.lastOptions.lookup !== "function") {
        reject(new Error("No pinned lookup is available."));
        return;
      }
      this.lastOptions.lookup(hostname, options, (error, addressOrList, family) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(options.all ? addressOrList : { address: addressOrList, family });
      });
    });
  },
};

class FakeAgent {
  destroy() {}
}

function recordPinnedLookup(hostname, options, error, addressOrList, family) {
  const all = Boolean(options && options.all);
  const addresses = all
    ? addressOrList
    : [{ address: addressOrList, family }];
  transport.pinnedLookupCalls.push({
    hostname,
    all,
    error: error || null,
    addresses,
  });
  if (!error && all) transport.lastPinned = addressOrList;
  if (!error && !all) transport.lastPinnedSingle = { address: addressOrList, family };
}

function capturePinnedLookup(options) {
  // Test-only: invoke the verifier's pinned lookup callback from the mock HTTPS
  // request handler. This records callback results. It does not perform actual
  // DNS resolution and does not select a real HTTPS socket address.
  if (typeof options.lookup !== "function") return;
  options.lookup(options.hostname, { all: true }, (error, addresses) => {
    recordPinnedLookup(options.hostname, { all: true }, error, addresses);
  });
  options.lookup(options.hostname, { all: false }, (error, address, family) => {
    recordPinnedLookup(options.hostname, { all: false }, error, address, family);
  });
}

mock.module("node:dns", {
  defaultExport: {
    promises: {
      lookup: (hostname, options) => {
        transport.dnsLookupCount += 1;
        return transport.lookup(hostname, options);
      },
    },
  },
});

mock.module("node:https", {
  defaultExport: {
    Agent: FakeAgent,
    request(options, callback) {
      transport.requestCount += 1;
      transport.lastOptions = options;
      capturePinnedLookup(options);

      const req = new EventEmitter();
      req.destroy = () => {};
      req.end = () => {
        if (transport.scenario === "hang") return;

        if (transport.scenario === "error") {
          queueMicrotask(() => {
            const error = new Error(transport.errorCode || "REQUEST_FAILED");
            error.code = transport.errorCode || "ECONNREFUSED";
            req.emit("error", error);
          });
          return;
        }

        const res = new EventEmitter();
        res.statusCode = transport.status;
        res.headers = transport.headers;
        res.rawHeaders = Array.isArray(transport.rawHeaders)
          ? transport.rawHeaders.slice()
          : rawHeadersFromMap(transport.headers);
        res.complete = transport.complete;
        res.destroy = () => {};

        queueMicrotask(() => {
          callback(res);
          if (transport.scenario === "headers-only") return;
          // An array body emits multiple consecutive data chunks so tests can
          // exercise cumulative streamed-size accounting.
          const chunks = Array.isArray(transport.body) ? transport.body : [transport.body];
          for (const chunk of chunks) {
            res.emit("data", Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          res.emit("end");
        });
      };
      return req;
    },
  },
});
