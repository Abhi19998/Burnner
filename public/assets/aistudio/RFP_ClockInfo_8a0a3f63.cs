using System.Runtime.InteropServices;

namespace RFPV3;

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct RFP_ClockInfo
{
	public byte setup_required;

	public uint osc_min;

	public uint osc_max;

	public uint cpu_min;

	public uint cpu_max;

	public uint pclk_min;

	public uint pclk_max;

	public byte supportclk_num;

	[MarshalAs(UnmanagedType.ByValArray, SizeConst = 8)]
	public byte[] supportclk;

	public byte cpuratio_num;

	[MarshalAs(UnmanagedType.ByValArray, SizeConst = 32)]
	public ushort[] cpuratio;

	public byte pclkratio_num;

	[MarshalAs(UnmanagedType.ByValArray, SizeConst = 32)]
	public ushort[] pclkratio;
}
