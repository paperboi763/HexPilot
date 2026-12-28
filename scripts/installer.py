"""Generate a per-user Windows Installer package from a packaged x64 app.
Usage from the project root: python3 scripts/installer.py dist/HexPilot-win32-x64
Run wixl -a x64 -o HexPilot.msi HexPilot.wxs from the same directory.
"""
import json,sys,uuid
from pathlib import Path
from xml.etree import ElementTree as ET
def guid(name):
 return str(uuid.uuid5(uuid.NAMESPACE_URL,'https://github.com/paperboi763/HexPilot/msi/'+name)).upper()
def append(parent,tag,**kw):
 return ET.SubElement(parent,tag,kw)
source=Path(sys.argv[1])
assert not source.is_absolute()
assert (source/'HexPilot.exe').is_file() and (source/'resources/app.asar').is_file()
version=json.loads(Path('client/package.json').read_text())['version']
root=ET.Element('Wix',xmlns='http://schemas.microsoft.com/wix/2006/wi')
p=append(root,'Product',Id=guid('version/'+version),UpgradeCode=guid('upgrade'),Language='1033',Manufacturer='HexPilot',Name='HexPilot',Version=version)
append(p,'Package',InstallerVersion='500',Compressed='yes',InstallScope='perUser')
append(p,'Media',Id='1',Cabinet='HexPilot.cab',EmbedCab='yes')
append(p,'MajorUpgrade',DowngradeErrorMessage='Eine neuere Version von HexPilot ist bereits installiert.')
append(p,'Icon',Id='HexPilot.ico',SourceFile='HexPilot.ico')
append(p,'Property',Id='ARPPRODUCTICON',Value='HexPilot.ico')
append(p,'Property',Id='ARPURLINFOABOUT',Value='https://github.com/paperboi763/HexPilot')
target=append(p,'Directory',Id='TARGETDIR',Name='SourceDir')
local=append(target,'Directory',Id='LocalAppDataFolder')
programs=append(local,'Directory',Id='PROGRAMS',Name='Programs')
app=append(programs,'Directory',Id='INSTALLDIR',Name='HexPilot')
menu=append(target,'Directory',Id='ProgramMenuFolder')
dirs={Path('.'):app}
feature=append(p,'Feature',Id='Client',Title='HexPilot',Level='1')
for i,f in enumerate(sorted(source.rglob('*'))):
 rel=f.relative_to(source)
 if f.is_dir():
  dirs[rel]=append(dirs[rel.parent],'Directory',Id='D'+str(i),Name=f.name)
  continue
 fid='HexPilotExe' if f.name=='HexPilot.exe' else 'F'+str(i)
 cid='C'+str(i)
 comp=append(dirs[rel.parent],'Component',Id=cid,Guid=guid('file/'+rel.as_posix()),Win64='yes')
 append(comp,'File',Id=fid,Source=f.as_posix(),Name=f.name)
 append(comp,'RegistryValue',Root='HKCU',Key='Software\\HexPilot\\Install',Name=guid('reg/'+rel.as_posix()),Value=version,Type='string',KeyPath='yes')
 append(feature,'ComponentRef',Id=cid)
comp=append(menu,'Component',Id='Menu',Guid=guid('startmenu'),Win64='yes')
append(comp,'Shortcut',Id='StartMenuShortcut',Name='HexPilot',Description='HexPilot TFT Companion',Target='[#HexPilotExe]',WorkingDirectory='INSTALLDIR',Icon='HexPilot.ico')
append(comp,'RegistryValue',Root='HKCU',Key='Software\\HexPilot\\Install',Name='Menu',Value=version,Type='string',KeyPath='yes')
append(feature,'ComponentRef',Id='Menu')
ET.indent(root)
ET.ElementTree(root).write('HexPilot.wxs',encoding='utf-8',xml_declaration=True)
