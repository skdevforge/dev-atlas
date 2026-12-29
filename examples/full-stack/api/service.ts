export function loadUsers() {
  return db.from('users').select('*')
}
function obsoleteHelper() { return [] }
