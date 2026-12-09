# TraceWire

TraceWire diagnoses a low-rate serial sensor stream. Its decoder runs as Rust compiled to WebAssembly. The Node service generates deterministic byte streams, splits them into read chunks, and records decoder decisions for the browser.

~~~sh
rustup target add wasm32-unknown-unknown
node build.mjs
node --test
node app.js
~~~

Open http://127.0.0.1:8100. Replay injected noise, then change the read chunk size. The valid frames and error offsets stay the same. The receiver rejects a frame with a mismatched CRC, a malformed COBS packet, and a packet that exceeds the buffer. A later valid frame is accepted and the sequence gap stays visible.

The frame carries version, 16-bit little-endian sequence, signed 16-bit little-endian sample, and big-endian CRC-16/CCITT-FALSE. COBS reserves zero as the delimiter. The receiver stores at most 16 encoded bytes and discards oversized frames until the next delimiter. Sequence deltas below half the wrap range advance the stream. A duplicate or late sample leaves that cursor unchanged. A real device reset must start a new session. CRC detects accidental errors in this demo and provides no authentication.

To decode a capture that uses this frame format, pass the raw binary file and an optional read size. The command streams bounded chunks into the same WebAssembly receiver and emits its byte-offset audit as JSON.

~~~sh
node cli.js capture.bin 8
~~~
