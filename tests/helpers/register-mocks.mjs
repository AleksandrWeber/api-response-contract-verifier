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
  body: Buffer.from('{"id":1}'),
  complete: true,
  errorCode: null,
  requestCount: 0,
  lastOptions: null,
  lastPinned: null,
  reset() {
    this.lookup = defaultLookup;
    this.scenario = "pass";
    this.status = 200;
    this.headers = { "content-type": "application/json" };
    this.body = Buffer.from('{"id":1}');
    this.complete = true;
    this.errorCode = null;
    this.requestCount = 0;
    this.lastOptions = null;
    this.lastPinned = null;
  },
};

class FakeAgent {
  destroy() {}
}

function capturePinnedLookup(options) {
  if (typeof options.lookup !== "function") return;
  options.lookup(options.hostname, { all: true }, (error, addresses) => {
    if (!error) transport.lastPinned = addresses;
  });
}

mock.module("node:dns", {
  defaultExport: {
    promises: {
      lookup: (hostname, options) => transport.lookup(hostname, options),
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
        res.complete = transport.complete;
        res.destroy = () => {};

        queueMicrotask(() => {
          callback(res);
          if (transport.scenario === "headers-only") return;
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
