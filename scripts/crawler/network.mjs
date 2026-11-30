import { BlockList,isIP } from 'node:net';
// Node's BlockList also matches IPv4 addresses against IPv4-mapped IPv6 ranges.
// Keep the families separate so blocking ::ffff:0:0/96 does not block the public IPv4 internet.
const ipv4=new BlockList(),ipv6=new BlockList();
for(const [ip,prefix] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.168.0.0',16],['224.0.0.0',4],['240.0.0.0',4]])ipv4.addSubnet(ip,prefix,'ipv4');
for(const [ip,prefix] of [['::',128],['::1',128],['::ffff:0:0',96],['fc00::',7],['fe80::',10],['ff00::',8]])ipv6.addSubnet(ip,prefix,'ipv6');
export function isPublicAddress(address){
 const family=isIP(address);
 return family===4?!ipv4.check(address,'ipv4'):family===6&&!ipv6.check(address,'ipv6');
}
