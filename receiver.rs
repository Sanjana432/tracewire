use std::cell::RefCell;

const LIMIT: usize = 16;

#[derive(Default)]
struct Receiver {
    frame: [u8; LIMIT],
    used: usize,
    discard: bool,
    sequence: u16,
    measurement: i16,
}

fn crc16(bytes: &[u8]) -> u16 {
    let mut crc = 0xffff_u16;
    for &byte in bytes {
        crc ^= u16::from(byte) << 8;
        for _ in 0..8 {
            crc = if crc & 0x8000 != 0 { (crc << 1) ^ 0x1021 } else { crc << 1 };
        }
    }
    crc
}

fn cobs_decode(input: &[u8], output: &mut [u8]) -> Option<usize> {
    let mut at = 0;
    let mut size = 0;
    while at < input.len() {
        let code = usize::from(input[at]);
        if code == 0 || at + code > input.len() { return None; }
        let values = &input[at + 1..at + code];
        output.get_mut(size..size + values.len())?.copy_from_slice(values);
        size += values.len();
        at += code;
        if code != 255 && at < input.len() {
            *output.get_mut(size)? = 0;
            size += 1;
        }
    }
    Some(size)
}

impl Receiver {
    fn push(&mut self, byte: u8) -> i32 {
        if byte != 0 {
            if self.discard { return 0; }
            if self.used == LIMIT {
                self.discard = true;
                return -3;
            }
            self.frame[self.used] = byte;
            self.used += 1;
            return 0;
        }
        let len = std::mem::take(&mut self.used);
        if std::mem::take(&mut self.discard) || len == 0 { return 0; }
        let mut decoded = [0_u8; 7];
        if cobs_decode(&self.frame[..len], &mut decoded) != Some(decoded.len()) || decoded[0] != 1 {
            return -1;
        }
        if crc16(&decoded[..5]) != u16::from_be_bytes([decoded[5], decoded[6]]) {
            return -2;
        }
        self.sequence = u16::from_le_bytes([decoded[1], decoded[2]]);
        self.measurement = i16::from_le_bytes([decoded[3], decoded[4]]);
        1
    }
}

thread_local! {
    static RECEIVER: RefCell<Receiver> = RefCell::new(Receiver::default());
}

#[no_mangle]
pub extern "C" fn push(byte: u32) -> i32 {
    RECEIVER.with(|receiver| receiver.borrow_mut().push(byte as u8))
}

#[no_mangle]
pub extern "C" fn sequence() -> u32 {
    RECEIVER.with(|receiver| u32::from(receiver.borrow().sequence))
}

#[no_mangle]
pub extern "C" fn measurement() -> i32 {
    RECEIVER.with(|receiver| i32::from(receiver.borrow().measurement))
}
