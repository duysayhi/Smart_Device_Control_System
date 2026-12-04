const path = '/quan-tri-agent';
const protocol = 'phone-commander:';

function isAdminLaunch(args) {
  return args.some(arg => {
    try {
      const uri = new URL(arg);
      return uri.protocol === protocol && uri.hostname === 'quan-tri-agent' &&
        (uri.pathname === '' || uri.pathname === '/') && !uri.username && !uri.password &&
        !uri.port && !uri.search && !uri.hash;
    } catch {
      return false;
    }
  });
}

function localAdminUrl(origin) {
  const backend = new URL(origin);
  if (backend.protocol !== 'http:' || backend.hostname !== '127.0.0.1' ||
      !backend.port || backend.username || backend.password) {
    throw Error('Địa chỉ Agent cục bộ không hợp lệ.');
  }
  return new URL(path, backend).href;
}

module.exports = { isAdminLaunch, localAdminUrl };
