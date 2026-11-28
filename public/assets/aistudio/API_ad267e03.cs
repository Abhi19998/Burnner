using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

namespace RFPV3;

public class API
{
	public delegate uint RFP_IPROC(IntPtr flash, uint type, uint pid, uint param1, IntPtr param2);

	public delegate uint RFP_QPROC(IntPtr flash, uint type, uint id_type, uint size, IntPtr data, ref uint output);

	public delegate void RFP_DPROC(IntPtr flash, uint type, uint size, IntPtr data);

	protected IntPtr _flash = new IntPtr(0);

	protected IntPtr _hex = new IntPtr(0);

	protected RFP_DPROC _dproc;

	protected bool _show_firmver;

	public List<string> ErrorMsgList = new List<string>();

	public readonly int MaxAreaNum = 32;

	private static API _instance;

	internal const string DllPath = "RFP.dll";

	public bool SuppressErrorMessage { get; set; }

	public static API Instance
	{
		get
		{
			if (_instance == null)
			{
				_instance = new API();
			}
			return _instance;
		}
	}

	public static API InstanceTest
	{
		get
		{
			return _instance;
		}
		set
		{
			_instance = value;
		}
	}

	[DllImport("RFP")]
	public static extern uint RFP_AutoProcedure(IntPtr flash, uint actions, IntPtr hex, int addrNum, uint[] startAddr, uint[] endAddr, uint sum_type, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetLastError();

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetLastErrorString(uint lang, [MarshalAs(UnmanagedType.LPStr)] StringBuilder buf);

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetCommList(uint comm_type, uint max_list, [In][Out] RFP_CommListInfo[] comm_info);

	[DllImport("RFP.dll")]
	private static extern IntPtr RFP_Open(uint dev_type, uint comm_type, string name, uint if_type, uint flag, RFP_IPROC iporc, RFP_QPROC qproc);

	[DllImport("RFP.dll")]
	private static extern uint RFP_Close(IntPtr flash, uint close_type);

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetCommStatus(IntPtr flash, ref RFP_CommStatus status);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SetPowerSupply(IntPtr flash, ushort voltage);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SetIO(IntPtr flash, uint out_bit, uint enable_bit);

	[DllImport("RFP.dll")]
	private static extern uint RFP_LoadParameter(IntPtr flash, string filename);

	[DllImport("RFP.dll")]
	private static extern uint RFP_Connect(IntPtr flash, uint mode_entry, uint init_baud, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SetConnectInfo(IntPtr flash, uint setup_type, uint size, byte[] data);

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetClockInfo(IntPtr flash, ref RFP_ClockInfo clkinfo);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SetupClock(IntPtr flash, byte clk_set, uint osc_clock, uint cpu_clock, uint peri_clock);

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetBaudrateInfo(IntPtr flash, ref RFP_BaudrateInfo baudinfo, [In][Out] uint[] baudrate);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SetupBaudrate(IntPtr flash, uint baudrate);

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetDeviceString(IntPtr flash, uint type, [MarshalAs(UnmanagedType.LPStr)] StringBuilder name);

	[DllImport("RFP.dll")]
	private static extern uint RFP_GetDeviceInfo(IntPtr flash, uint type, out uint data);

	[DllImport("RFP.dll")]
	private static extern byte RFP_GetMemoryInfo(IntPtr flash, [In][Out] RFP_MemoryAreaInfo[] area_info);

	[DllImport("RFP.dll")]
	private static extern uint RFP_CheckAreaOver(IntPtr flash, IntPtr hex);

	[DllImport("RFP.dll")]
	private static extern uint RFP_HexChecksum(IntPtr flash, IntPtr hex, uint sum_type, uint area, uint flag, ref uint hex_sum);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SaveParameter(IntPtr flash, string filename);

	[DllImport("RFP.dll")]
	private static extern uint RFP_BlankCheck(IntPtr flash, uint area, uint flag, ref uint isBlank);

	[DllImport("RFP.dll")]
	private static extern uint RFP_Erase(IntPtr flash, uint area, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_Write(IntPtr flash, IntPtr hex, uint area, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_Verify(IntPtr flash, IntPtr hex, uint area, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_Read(IntPtr flash, IntPtr hex, uint area, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_Checksum(IntPtr flash, uint sum_type, uint area, uint flag, ref uint device_sum);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeBlankCheck(IntPtr flash, uint start_addr, uint end_addr, uint flag, ref uint isBlank);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeEraseArray(IntPtr flash, uint addr_num, uint[] start_addr, uint[] end_addr, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeWriteArray(IntPtr flash, IntPtr hex, uint addr_num, uint[] start_addr, uint[] end_addr, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeVerifyArray(IntPtr flash, IntPtr hex, uint addr_num, uint[] start_addr, uint[] end_addr, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeChecksum(IntPtr flash, uint sum_type, uint start_addr, uint end_addr, uint flag, ref uint device_sum);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeRead(IntPtr flash, IntPtr hex, uint start_addr, uint end_addr, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeReadArray(IntPtr flash, IntPtr hex, uint addr_num, uint[] start_addr, uint[] end_addr, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_RangeCopyHex(IntPtr flash, IntPtr ihex, IntPtr ohex, uint addr_num, uint[] start_addr, uint[] end_addr, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_ReadDeviceOption(IntPtr flash, IntPtr hex, uint opt_type, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFP_BootCommand(IntPtr flash, uint type, uint flag);

	[DllImport("RFP.dll")]
	private static extern IntPtr RFPHex_Create();

	[DllImport("RFP.dll")]
	private static extern void RFPHex_Delete(IntPtr hex);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_SetPassword(IntPtr hex, byte[] password, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_LoadFile(IntPtr hex, string filename, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_LoadBinary(IntPtr hex, uint offset, string filename, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_SetData(IntPtr hex, uint address, uint size, byte[] data, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_GetData(IntPtr hex, uint address, uint size, [Out][MarshalAs(UnmanagedType.LPArray)] byte[] data, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_CheckFileType(string filename, ref uint file_type);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_GetFileInfo(string filename, ref uint file_size, ref uint file_crc);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_SetOption(IntPtr hex, uint opt_type, uint size, IntPtr data);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_GetOptionSize(IntPtr hex, uint opt_type);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_GetOption(IntPtr hex, uint opt_type, uint size, [MarshalAs(UnmanagedType.LPArray)] byte[] data);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_SaveFile(IntPtr hex, string filename, uint file_type, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_SaveBinary(IntPtr hex, string filename, uint address, uint size, uint flag);

	[DllImport("RFP.dll")]
	private static extern uint RFPHex_GetChecksum(IntPtr hex, uint sum_type, uint start_addr, uint end_addr, uint flag, ref uint hex_sum);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SetDrvConfig(IntPtr flash, uint mode, RFP_DPROC dproc);

	[DllImport("RFP.dll")]
	private static extern uint RFP_SetFlashConfig(IntPtr flash, uint conf_type, uint conf_data);

	public virtual uint GetLastError()
	{
		uint num = RFP_GetLastError();
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetLastErrorString(uint lang, ref string message)
	{
		StringBuilder stringBuilder = new StringBuilder(513);
		uint result = RFP_GetLastErrorString(lang, stringBuilder);
		message = stringBuilder.ToString();
		return result;
	}

	public virtual uint GetCommList(uint comm_type, uint max_list, RFP_CommListInfo[] comm_info)
	{
		return RFP_GetCommList(comm_type, max_list, comm_info);
	}

	public virtual uint Open(uint dev_type, uint comm_type, string name, uint if_type, uint flag, RFP_IPROC iproc, RFP_QPROC qproc)
	{
		_flash = RFP_Open(dev_type, comm_type, name, if_type, flag, iproc, qproc);
		if (_flash == IntPtr.Zero)
		{
			AddErrorMsgToList(3774873599u);
			return 3774873599u;
		}
		if (_dproc != null)
		{
			RFP_SetDrvConfig(_flash, 0u, _dproc);
		}
		if (_show_firmver)
		{
			RFP_SetFlashConfig(_flash, 1380339713u, 1u);
		}
		return 0u;
	}

	public virtual uint Close(uint close_type = 0u)
	{
		uint num = 0u;
		if (_flash != IntPtr.Zero)
		{
			num = RFP_Close(_flash, close_type);
			_flash = new IntPtr(0);
		}
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetCommStatus(ref RFP_CommStatus status)
	{
		uint num = RFP_GetCommStatus(_flash, ref status);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SetPowerSupply(ushort voltage)
	{
		uint num = RFP_SetPowerSupply(_flash, voltage);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SetIO(uint out_bit, uint enable_bit)
	{
		uint num = RFP_SetIO(_flash, out_bit, enable_bit);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint LoadParameter(string filename)
	{
		uint num = RFP_LoadParameter(_flash, filename);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint Connect(uint mode_entry, uint init_baud, uint flag)
	{
		uint num = RFP_Connect(_flash, mode_entry, init_baud, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SetConnectInfo(uint setup_type, uint size, byte[] data)
	{
		uint num = RFP_SetConnectInfo(_flash, setup_type, size, data);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetClockInfo(ref RFP_ClockInfo clkinfo)
	{
		uint num = RFP_GetClockInfo(_flash, ref clkinfo);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SetupClock(uint osc_clock, uint cpu_clock = 0u, uint peri_clock = 0u)
	{
		uint num = RFP_SetupClock(_flash, 0, osc_clock, cpu_clock, peri_clock);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetBaudrateInfo(ref RFP_BaudrateInfo baudinfo, uint[] baudrate)
	{
		uint num = RFP_GetBaudrateInfo(_flash, ref baudinfo, baudrate);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SetupBaudrate(uint baudrate)
	{
		uint num = RFP_SetupBaudrate(_flash, baudrate);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetDeviceInfo(uint type, out string name)
	{
		StringBuilder stringBuilder = new StringBuilder(64);
		uint num = RFP_GetDeviceString(_flash, type, stringBuilder);
		name = stringBuilder.ToString();
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetDeviceInfo(uint type, out uint data)
	{
		uint num = RFP_GetDeviceInfo(_flash, type, out data);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetDeviceInfo(uint type, out bool data)
	{
		uint deviceInfo = GetDeviceInfo(type, out uint data2);
		data = data2 != 0;
		return deviceInfo;
	}

	public virtual byte GetMemoryInfo(RFP_MemoryAreaInfo[] area_info)
	{
		byte b = RFP_GetMemoryInfo(_flash, area_info);
		if (b == 0)
		{
			AddErrorMsgToList(3774873599u);
		}
		return b;
	}

	public virtual uint CheckAreaOver()
	{
		uint num = RFP_CheckAreaOver(_flash, _hex);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint HexChecksum(uint sum_type, uint area, ref uint hex_sum)
	{
		uint num = RFP_HexChecksum(_flash, _hex, sum_type, area, 0u, ref hex_sum);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SaveParameter(string filename)
	{
		uint num = RFP_SaveParameter(_flash, filename);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint BlankCheck(uint area, ref uint isBlank)
	{
		uint num = RFP_BlankCheck(_flash, area, 0u, ref isBlank);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint Erase(uint area)
	{
		uint num = RFP_Erase(_flash, area, 0u);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint Write(uint area, uint flag)
	{
		uint num = RFP_Write(_flash, _hex, area, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint Verify(uint area, uint flag)
	{
		uint num = RFP_Verify(_flash, _hex, area, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint Read(uint area, uint flag)
	{
		uint num = RFP_Read(_flash, _hex, area, flag);
		AddErrorMsgToList(num);
		return num;
	}

	private static byte[] Intptr2byte(object obj)
	{
		//IL_0041: Unknown result type (might be due to invalid IL or missing references)
		int num = Marshal.SizeOf(obj);
		IntPtr intPtr = Marshal.AllocHGlobal(num);
		try
		{
			Marshal.StructureToPtr(obj, intPtr, fDeleteOld: false);
			byte[] array = new byte[num];
			Marshal.Copy(intPtr, array, 0, array.Length);
			return array;
		}
		catch (Exception ex)
		{
			Marshal.FreeHGlobal(intPtr);
			MessageBox.Show(ex.ToString());
		}
		return null;
	}

	public virtual uint Checksum(uint sum_type, uint area, ref uint device_sum)
	{
		uint num = RFP_Checksum(_flash, sum_type, area, 0u, ref device_sum);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeBlankCheck(uint start_addr, uint end_addr, ref uint isBlank)
	{
		uint num = RFP_RangeBlankCheck(_flash, start_addr, end_addr, 0u, ref isBlank);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeErase(uint addr_num, uint[] start_addr, uint[] end_addr)
	{
		uint num = RFP_RangeEraseArray(_flash, addr_num, start_addr, end_addr, 0u);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeWrite(uint addr_num, uint[] start_addr, uint[] end_addr, uint flag)
	{
		uint num = RFP_RangeWriteArray(_flash, _hex, addr_num, start_addr, end_addr, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeVerify(uint addr_num, uint[] start_addr, uint[] end_addr, uint flag)
	{
		uint num = RFP_RangeVerifyArray(_flash, _hex, addr_num, start_addr, end_addr, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeChecksum(uint sum_type, uint start_addr, uint end_addr, ref uint hex_sum)
	{
		uint num = RFP_RangeChecksum(_flash, sum_type, start_addr, end_addr, 0u, ref hex_sum);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeRead(uint start_addr, uint end_addr, uint flag)
	{
		uint num = RFP_RangeRead(_flash, _hex, start_addr, end_addr, flag);
		Intptr2byte(_flash);
		Intptr2byte(_hex);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeRead(uint addr_num, uint[] start_addr, uint[] end_addr, uint flag)
	{
		uint num = RFP_RangeReadArray(_flash, _hex, addr_num, start_addr, end_addr, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint RangeModifyHex(uint addr_num, uint[] start_addr, uint[] end_addr, uint flag)
	{
		IntPtr intPtr = RFPHex_Create();
		uint num = RFP_RangeCopyHex(_flash, _hex, intPtr, addr_num, start_addr, end_addr, flag);
		if (num == 0)
		{
			RFPHex_Delete(_hex);
			_hex = intPtr;
		}
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint ReadDeviceOption(uint opt_type)
	{
		uint num = RFP_ReadDeviceOption(_flash, _hex, opt_type, 0u);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint BootCommand(uint type)
	{
		uint num = RFP_BootCommand(_flash, type, 0u);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint CreateHex()
	{
		DeleteHex();
		_hex = RFPHex_Create();
		if (_hex == IntPtr.Zero)
		{
			AddErrorMsgToList(3774873599u);
			return 3774873599u;
		}
		return 0u;
	}

	public virtual void DeleteHex()
	{
		if (_hex != IntPtr.Zero)
		{
			RFPHex_Delete(_hex);
			_hex = new IntPtr(0);
		}
	}

	public virtual uint SetPassword(byte[] password)
	{
		uint num = RFPHex_SetPassword(_hex, password, 0u);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint LoadFile(string filename, uint flag)
	{
		uint num = RFPHex_LoadFile(_hex, filename, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint LoadBinary(uint offset, string filename, uint flag)
	{
		uint num = RFPHex_LoadBinary(_hex, offset, filename, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SetData(uint address, uint size, byte[] data, uint flag)
	{
		uint num = RFPHex_SetData(_hex, address, size, data, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetData(uint address, uint size, byte[] data, uint flag)
	{
		uint num = RFPHex_GetData(_hex, address, size, data, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint CheckSupportedFileType(string filename, out uint file_type)
	{
		file_type = 0u;
		uint num = RFPHex_CheckFileType(filename, ref file_type);
		AddErrorMsgToList(num);
		if (num == 0)
		{
			if (file_type == 30)
			{
				file_type = 0u;
			}
			if (file_type == 0)
			{
				num = 3808428039u;
			}
		}
		return num;
	}

	public virtual uint GetFileInfo(string filename, out uint file_size, out uint file_crc)
	{
		file_size = 0u;
		file_crc = 0u;
		uint num = RFPHex_GetFileInfo(filename, ref file_size, ref file_crc);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SetOption(uint opt_type, uint size, byte[] data)
	{
		GCHandle gCHandle = GCHandle.Alloc(data, GCHandleType.Pinned);
		uint num = RFPHex_SetOption(_hex, opt_type, size, gCHandle.AddrOfPinnedObject());
		gCHandle.Free();
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetOptionSize(uint opt_type)
	{
		return RFPHex_GetOptionSize(_hex, opt_type);
	}

	public virtual uint GetOption(uint opt_type, uint size, byte[] data)
	{
		uint num = RFPHex_GetOption(_hex, opt_type, size, data);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SaveFile(string filename, uint file_type, uint flag)
	{
		uint num = RFPHex_SaveFile(_hex, filename, file_type, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint SaveBinary(string filename, uint address, uint size, uint flag)
	{
		uint num = RFPHex_SaveBinary(_hex, filename, address, size, flag);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual uint GetChecksum(uint sum_type, uint start_addr, uint end_addr, ref uint hex_sum)
	{
		uint num = RFPHex_GetChecksum(_hex, sum_type, start_addr, end_addr, 0u, ref hex_sum);
		AddErrorMsgToList(num);
		return num;
	}

	public virtual void RegisterDrvProc(RFP_DPROC dproc)
	{
		_dproc = dproc;
	}

	public virtual void EnableBootFirmVer()
	{
		_show_firmver = true;
	}

	protected void AddErrorMsgToList(uint errorID)
	{
	}

	public virtual uint AutoProcedure(Constants.AutoProcedureActions actions, int addrNum, uint[] startAddr, uint[] endAddr, Constants.ChecksumOptionType sumType, Constants.AutoProcedureFlags flags = Constants.AutoProcedureFlags.None)
	{
		uint num = RFP_AutoProcedure(_flash, (uint)actions, _hex, addrNum, startAddr, endAddr, (uint)sumType, (uint)flags);
		AddErrorMsgToList(num);
		return num;
	}

	internal static bool IsImageFileType(uint file_type)
	{
		if (file_type != 20 && file_type != 10)
		{
			return file_type == 41;
		}
		return true;
	}

	internal static bool IsEncryptedFileType(uint file_type)
	{
		if (file_type != 40)
		{
			return file_type == 41;
		}
		return true;
	}
}
