using System.Runtime.InteropServices;

namespace RFPV3;

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct RFP_BaudrateInfo
{
	public byte setup_required;

	public uint cpu_clock;

	public uint peri_clock;

	public byte baud_type;

	public uint baud_min;

	public uint baud_max;

	public uint baud_num;

	public uint baud_default;
}
