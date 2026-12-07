// Human-friendly reference codes, generated with a cryptographic random source.
// The alphabet leaves out look-alike characters (0/O, 1/I/L) so codes are easy to read aloud.
import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const chunk = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export const roomCode = () => `PPL-${chunk(4)}-${chunk(4)}`;            // video room
export const memberNumber = () => `PM-${chunk(8)}`;                     // membership card
export const sickNoteCode = () => `${chunk(4)}-${chunk(4)}-${chunk(4)}`; // printed on the note
export const orderNumber = (now = new Date()) =>
  `ORD-${now.toISOString().slice(0, 10).replaceAll("-", "")}-${chunk(5)}`;
