fn heartbeat(record: &[u8]) -> Vec<u8> {
    let payload = u16::from_be_bytes([record[1], record[2]]) as usize; // the claimed length
    record[3..3 + payload].to_vec() // slicing checks the range at run time
}
fn main() {
    let claimed: u16 = std::env::args().nth(1).unwrap().parse().unwrap();
    let mut record = vec![1u8];
    record.extend_from_slice(&claimed.to_be_bytes());
    record.extend_from_slice(b"HAT");
    let reply = heartbeat(&record);
    println!("claimed {} bytes, reply: {}", claimed, String::from_utf8_lossy(&reply));
}
