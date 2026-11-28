using System.Runtime.InteropServices;

namespace RFPV3;

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct RFP_DetailError
{
	public uint result;

	public uint ext_code;

	[MarshalAs(UnmanagedType.ByValArray, SizeConst = 4)]
	public uint[] info;
}
