using System.Runtime.InteropServices;

namespace RFPV3;

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct RFP_CommListInfo
{
	[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)]
	public string name;

	[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)]
	public string desc_name;

	public byte enable;

	public uint flag;
}
