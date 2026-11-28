using System.Runtime.InteropServices;

namespace RFPV3;

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct RFP_TargetStatus
{
	public ushort uvcc;

	public byte ucon;

	public byte urst;

	public uint port_bit;
}
