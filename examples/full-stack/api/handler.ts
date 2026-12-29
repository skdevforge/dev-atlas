import { loadUsers } from './service'
export function handle(req, res) {
  return loadUsers()
}
