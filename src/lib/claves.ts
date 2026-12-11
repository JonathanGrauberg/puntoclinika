/** Alfabeto sin letras ni números que se confunden (0/o, 1/l/i): para dictarla o leerla de un papel. */
const ALFABETO = "abcdefghjkmnpqrstuvwxyz23456789";

/** Clave al azar tipo "k7mq-x2pd-9bhn": 12 caracteres, ~58 bits. Sirve en el servidor y en el navegador. */
export function generarClave() {
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  const letras = Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]);
  return [letras.slice(0, 4), letras.slice(4, 8), letras.slice(8, 12)].map((g) => g.join("")).join("-");
}
