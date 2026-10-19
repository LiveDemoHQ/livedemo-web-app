import { useSelector } from 'react-redux'
import ENV from '../config.json'

// Public demo / agent links use the workspace's custom domain once it is active (Settings > Custom domain)
export function shareOrigin(workspace) {
  const domain = workspace && workspace.customDomain
  return domain && domain.status === 'active' ? `https://${domain.hostname}` : ENV.SERVER_URL
}

export default function useShareOrigin() {
  return shareOrigin(useSelector(state => state.workspacesReducer.currentSelectedWorkspace))
}
