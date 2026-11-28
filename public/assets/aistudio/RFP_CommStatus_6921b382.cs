using System.Runtime.InteropServices;

namespace RFPV3;

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct RFP_CommStatus
{
	[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)]
	public string name;

	public uint version_old;

	public uint version;

	public ushort vcc;
}
