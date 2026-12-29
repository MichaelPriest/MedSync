// Use only internal destinations when a company session changes.
export const getAccessArea = value => ['saas', 'assinante'].includes(value) ? value : 'sistema'
export const getLoginPath = area => {
  const normalized = getAccessArea(area)
  return normalized === 'sistema' ? '/login' : '/login?acesso=' + normalized
}
export const getPostLoginPath = area => getAccessArea(area) === 'saas' ? '/dashboard-saas'
  : getAccessArea(area) === 'assinante' ? '/escolher-empresa?acesso=assinante' : '/escolher-empresa'
export const eligibleCompanies = (rows, subscriber) => subscriber ? rows.filter(row => row.papel === 'admin_grupo') : rows
export const companyDestination = subscriber => subscriber ? '/assinante' : '/dashboard'
export const normalizeCompanyDestination = target => companyDestination(target === '/assinante')
