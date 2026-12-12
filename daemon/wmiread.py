#!/usr/bin/env python3
# NetCraft's Windows reader (run by the probe in craft-net): fixed WQL SELECT queries over DCOM/WMI with Impacket.
# Read-only: it only calls IWbemServices.ExecQuery (no wmiexec, no methods, no writes). The login comes on stdin as
# JSON {host, user, secret} (never on the command line); it prints JSON {ok, data:{class: [rows]}} or {ok:false, error}.
import json, sys, signal
signal.signal(signal.SIGALRM, lambda *a: (print(json.dumps({'ok': False, 'error': 'Windows did not answer in time'})), sys.exit(0)))
signal.alarm(80)
Q = {
  'system':   'SELECT Manufacturer, Model, Name, Domain, TotalPhysicalMemory, NumberOfProcessors, SystemType FROM Win32_ComputerSystem',
  'product':  'SELECT IdentifyingNumber, UUID, Vendor, Name, Version FROM Win32_ComputerSystemProduct',
  'bios':     'SELECT Manufacturer, SMBIOSBIOSVersion, ReleaseDate, SerialNumber FROM Win32_BIOS',
  'board':    'SELECT Manufacturer, Product, SerialNumber FROM Win32_BaseBoard',
  'enclosure':'SELECT SerialNumber, SMBIOSAssetTag FROM Win32_SystemEnclosure',
  'cpu':      'SELECT Name, NumberOfCores, NumberOfLogicalProcessors FROM Win32_Processor',
  'memory':   'SELECT DeviceLocator, Capacity, Speed, Manufacturer, PartNumber, SerialNumber, SMBIOSMemoryType FROM Win32_PhysicalMemory',
  'disks':    'SELECT Model, SerialNumber, Size, InterfaceType, MediaType, Index FROM Win32_DiskDrive',
  'volumes':  'SELECT DeviceID, VolumeName, FileSystem, Size, FreeSpace FROM Win32_LogicalDisk WHERE DriveType = 3',
  'os':       'SELECT Caption, Version, BuildNumber, OSArchitecture, LastBootUpTime, InstallDate FROM Win32_OperatingSystem',
  'gpu':      'SELECT Name, DriverVersion, AdapterRAM FROM Win32_VideoController',
  'nics':     'SELECT Description, MACAddress, Speed FROM Win32_NetworkAdapter WHERE PhysicalAdapter = TRUE',
  'software': 'SELECT Name, Version, Vendor FROM Win32_InstalledWin32Program',
}
def main():
  o = json.loads(sys.stdin.read() or '{}'); host = str(o.get('host', '')); user = str(o.get('user', '')); pw = str(o.get('secret', ''))
  dom = ''
  if '\\' in user: dom, user = user.split('\\', 1)
  elif '@' in user: user, dom = user.split('@', 1)
  from impacket.dcerpc.v5.dcomrt import DCOMConnection
  from impacket.dcerpc.v5.dcom import wmi
  from impacket.dcerpc.v5.dtypes import NULL
  dcom = None
  try:
    dcom = DCOMConnection(host, user, pw, dom, '', '', oxidResolver=True, doKerberos=False)
    lg = wmi.IWbemLevel1Login(dcom.CoCreateInstanceEx(wmi.CLSID_WbemLevel1Login, wmi.IID_IWbemLevel1Login))
    svc = lg.NTLMLogin('//./root/cimv2', NULL, NULL); lg.RemRelease()
    data, missing = {}, []
    for k, q in Q.items():
      rows = []
      try:
        en = svc.ExecQuery(q)
        while len(rows) < (3000 if k == 'software' else 64):
          try: rec = en.Next(0xffffffff, 1)[0].getProperties()
          except Exception as e:
            if 'S_FALSE' in str(e): break
            raise
          rows.append({n: (v['value'] if not isinstance(v['value'], bytes) else v['value'].decode('utf-8', 'replace')) for n, v in rec.items()})
        en.RemRelease()
      except Exception as e:
        missing.append(k); continue
      data[k] = rows
    svc.RemRelease()
    print(json.dumps({'ok': True, 'data': data, 'missing': missing}, default=str))
  except Exception as e:
    t = str(e)
    if 'access_denied' in t.lower() or 'logon_failure' in t.lower() or 'rpc_s_access_denied' in t.lower(): t = 'the login was refused (or this account may not use WMI remotely)'
    elif 'Connection refused' in t or 'timed out' in t or 'No route' in t: t = 'no Windows answer (port 135: is it a Windows PC, and does its firewall allow WMI from this server?)'
    print(json.dumps({'ok': False, 'error': t[:300]}))
  finally:
    try:
      if dcom: dcom.disconnect()
    except Exception: pass
main()
