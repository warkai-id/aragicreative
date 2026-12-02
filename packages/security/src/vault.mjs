/** Master-key validation for the encrypted key pools.
 * Dulu modul ini menyimpan slot vault (story_llm/image/video/volcengine_las/
 * voice/publishing) — semuanya dihapus 2 Des 2026: kunci provider hanya
 * hidup di key pools (888api/hubmodel). Tersisa validateVaultKey saja.
 */
// Tidak ada slot vault lagi dan tidak ada lagi createEncryptedVault:
 // kunci provider hanya hidup di key pools (888api/hubmodel). Modul ini
 // dipertahankan hanya untuk validateVaultKey yang dipakai key-pools.mjs.
export function validateVaultKey(base64){
  if(typeof base64!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(base64))throw Error('VAULT_KEY_INVALID');
  const buf=Buffer.from(base64,'base64');if(buf.length!==32||buf.toString('base64')!==base64)throw Error('VAULT_KEY_INVALID');return buf;
}
