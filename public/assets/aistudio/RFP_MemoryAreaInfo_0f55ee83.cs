using System.Runtime.InteropServices;

namespace RFPV3;

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct RFP_MemoryAreaInfo
{
	public uint area;

	public uint address;

	public uint size;

	public uint write_unitsize;

	public uint erase_unitsize;

	public uint attribute;
}
